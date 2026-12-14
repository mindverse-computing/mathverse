/* Compact, unscaled overview of a subject's selected theorem projects. */
window.renderTheoremOverview = function(data) {
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const columnGap = 44, rowGap = 20, padding = 16;
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = '14px Georgia, serif';
  const words = data.projects.flatMap(project => project.title.split(/\s+/));
  const cardWidth = Math.max(220, ...words.map(word => Math.ceil(measure.measureText(word).width) + 28));
  const titles = {};
  data.projects.forEach(project => {
    const lines = []; let line = '';
    project.title.split(/\s+/).forEach(word => {
      const next = line ? line + ' ' + word : word;
      if (line && measure.measureText(next).width > cardWidth - 28) {
        lines.push(line); line = word;
      } else line = next;
    });
    if (line) lines.push(line);
    titles[project.id] = lines;
  });
  const cardHeight = Math.max(84, 55 + 16 * Math.max(...Object.values(titles).map(lines => lines.length)));
  const levels = Object.fromEntries(data.projects.map(project => [project.id, 0]));
  for (let pass = 0; pass < data.projects.length; pass++) {
    data.links.forEach(link => { levels[link.target] = Math.max(levels[link.target], levels[link.source] + 1); });
  }
  const groups = {};
  data.projects.forEach(project => (groups[levels[project.id]] ||= []).push(project));
  const adjacent = data.links.filter(link => levels[link.target] === levels[link.source] + 1);
  // At most two imports per subject skip a column. Give each its own outside row.
  const bypass = new Map(data.links.filter(link => levels[link.target] > levels[link.source] + 1)
    .map((link, i) => [link, i % 2 ? 1 : -1]));
  function rank(project) {
    for (const [link, side] of bypass) {
      if (link.source === project.id || link.target === project.id) return side * data.projects.length;
    }
    // Place related cards together to avoid crossing adjacent imports.
    const incoming = adjacent.filter(link => link.target === project.id);
    if (!incoming.length) return 0;
    return incoming.reduce((total, link) => total + groups[levels[link.source]].findIndex(p => p.id === link.source), 0) / incoming.length;
  }
  const top = padding + (bypass.size ? 8 : 0), bottom = padding + (bypass.size > 1 ? 8 : 0);
  const columns = data.links.length ? Math.max(...Object.values(levels)) + 1 : Math.min(3, data.projects.length);
  const rows = data.links.length ? Math.max(...Object.values(groups).map(group => group.length)) : Math.ceil(data.projects.length / columns);
  const width = padding * 2 + columns * cardWidth + (columns - 1) * columnGap;
  const height = top + bottom + rows * cardHeight + (rows - 1) * rowGap;
  const positions = {};
  if (data.links.length) {
    Object.entries(groups).forEach(([level, projects]) => projects.sort((a,b) => rank(a) - rank(b)).forEach((project, i) => {
      positions[project.id] = [padding + Number(level) * (cardWidth + columnGap), top + (rows - projects.length) * (cardHeight + rowGap) / 2 + i * (cardHeight + rowGap)];
    }));
  } else {
    data.projects.forEach((project, i) => { positions[project.id] = [padding + (i % columns) * (cardWidth + columnGap), padding + Math.floor(i / columns) * (cardHeight + rowGap)]; });
  }
  function port(link, endpoint) {
    const other = endpoint === 'source' ? 'target' : 'source';
    const shared = adjacent.filter(edge => edge[endpoint] === link[endpoint])
      .sort((a,b) => positions[a[other]][1] - positions[b[other]][1]);
    return positions[link[endpoint]][1] + cardHeight / 2 + (shared.indexOf(link) - (shared.length - 1) / 2) * 20;
  }
  function route(link) {
    const [x1,y1] = positions[link.source], [x2,y2] = positions[link.target];
    if (bypass.has(link)) {
      const side = bypass.get(link), lane = side < 0 ? 4 : height - 4;
      const start = x1 + cardWidth / 2, end = x2 + cardWidth / 2, turn = lane - side * 8;
      const from = side < 0 ? y1 : y1 + cardHeight, to = (side < 0 ? y2 : y2 + cardHeight) + side * 2;
      return `M${start} ${from} V${turn} Q${start} ${lane} ${start+8} ${lane} H${end-8} Q${end} ${lane} ${end} ${turn} V${to}`;
    }
    const start = x1 + cardWidth, bend = (start + x2 - 10) / 2;
    const from = port(link, 'source'), to = port(link, 'target');
    return `M${start} ${from} C${bend} ${from},${bend} ${to},${x2-10} ${to} H${x2-2}`;
  }
  let svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="group" aria-label="${escape(data.subject)} theorem dependency graph">`;
  if (data.links.length) {
    svg += '<desc>Each arrow points from a supporting theorem to the proof that uses it.</desc><defs><marker id="theorem-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="8" orient="auto"><polygon points="0,0 10,5 0,10" fill="#00529b"/></marker></defs>';
  }
  data.links.forEach(link => {
    const label = escape(`${link.source} to ${link.target} · ${link.label}. ${link.detail}`);
    svg += `<path class="edge" data-source="${escape(link.source)}" data-target="${escape(link.target)}" d="${route(link)}" marker-end="url(#theorem-arrow)" role="img" aria-label="${label}"><title>${label}</title></path>`;
  });
  data.projects.forEach(project => {
    const [x,y] = positions[project.id];
    svg += `<a href="#${escape(project.id)}" class="graph-node" aria-label="Explore ${escape(project.title)}"><rect x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" rx="6"/><text x="${x+14}" y="${y+19}" class="id">${escape(project.id)}</text>${titles[project.id].map((line,i) => `<text x="${x+14}" y="${y+40+i*16}" class="title">${escape(line)}</text>`).join('')}<text x="${x+14}" y="${y+cardHeight-12}" class="sub">${project.nodes.length} agents · ${project.edges.length} transfer${project.edges.length===1?'':'s'}</text></a>`;
  });
  const container = document.getElementById('overview-graph');
  container.innerHTML = svg + '</svg>';
  container.tabIndex = 0;
};
