(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const topbar = document.getElementById('topbar');
  const howto = document.getElementById('howto');

  howto.innerHTML = `
  ・マウス/指でスタートからドラッグして線を引きます<br>
  ・ルール：上下左右に1マスずつ移動／同じマスは2回通れない<br>
  ・全マスを1回ずつ通ってゴールに到達するとクリア<br>
  ・R：リスタート
  `;

  const N = 5;

  // Fixed solvable puzzles (Hamiltonian paths for 5x5)
  const puzzles = [
    // path visiting all 25 cells, start at (0,0) end at (4,4)
    { start:[0,0], end:[4,4], path:[
      [0,0],[1,0],[2,0],[3,0],[4,0],
      [4,1],[3,1],[2,1],[1,1],[0,1],
      [0,2],[1,2],[2,2],[3,2],[4,2],
      [4,3],[3,3],[2,3],[1,3],[0,3],
      [0,4],[1,4],[2,4],[3,4],[4,4],
    ]},
    // start (0,4) end (4,0)
    { start:[0,4], end:[4,0], path:[
      [0,4],[1,4],[2,4],[3,4],[4,4],
      [4,3],[3,3],[2,3],[1,3],[0,3],
      [0,2],[1,2],[2,2],[3,2],[4,2],
      [4,1],[3,1],[2,1],[1,1],[0,1],
      [0,0],[1,0],[2,0],[3,0],[4,0],
    ]},
  ];

  let puzzle, visited, current, dragging, status;

  function reset(){
    puzzle = puzzles[Math.floor(Math.random()*puzzles.length)];
    visited = Array.from({length:N},()=>Array(N).fill(false));
    current = null;
    dragging = false;
    status = {clear:false, fail:false, steps:0};
    updateTopbar();
    draw();
  }

  function updateTopbar(){
    topbar.innerHTML='';
    const kpi=document.createElement('div');
    kpi.className='kpi';
    const filled = visited.flat().filter(Boolean).length;
    kpi.innerHTML = `
      <span>Visited: <b style="color:var(--text)">${filled}/${N*N}</b></span>
      <span>Steps: <b style="color:var(--text)">${status.steps}</b></span>
      <span>Status: <b style="color:${status.clear?'var(--good)':status.fail?'var(--danger)':'var(--accent)'}">${status.clear?'CLEAR':status.fail?'MISS':'DRAW'}</b></span>
    `;
    const btn = document.createElement('button');
    btn.textContent='Restart (R)';
    btn.onclick=reset;
    topbar.appendChild(kpi);
    topbar.appendChild(btn);
  }

  function cellFromPos(px, py){
    const size = Math.min(canvas.width, canvas.height) * 0.86;
    const ox = (canvas.width - size)/2;
    const oy = (canvas.height - size)/2;
    const cs = size / N;
    const x = Math.floor((px - ox)/cs);
    const y = Math.floor((py - oy)/cs);
    if (x<0||y<0||x>=N||y>=N) return null;
    return {x,y, ox, oy, cs, size};
  }

  function isStart(x,y){ return x===puzzle.start[0] && y===puzzle.start[1]; }
  function isEnd(x,y){ return x===puzzle.end[0] && y===puzzle.end[1]; }

  function startAt(cell){
    if (!cell) return;
    if (!isStart(cell.x, cell.y)) return;
    visited[cell.y][cell.x] = true;
    current = {x:cell.x, y:cell.y};
    status.steps = 0;
    dragging = true;
    status.fail=false; status.clear=false;
    updateTopbar();
    draw();
  }

  function tryMoveTo(cell){
    if (!dragging || status.fail || status.clear) return;
    if (!cell) return;
    const dx = cell.x - current.x;
    const dy = cell.y - current.y;
    if (Math.abs(dx)+Math.abs(dy) !== 1) return; // must be adjacent
    if (visited[cell.y][cell.x]) { status.fail=true; updateTopbar(); draw(); return; }
    visited[cell.y][cell.x]=true;
    current = {x:cell.x, y:cell.y};
    status.steps++;
    const filled = visited.flat().filter(Boolean).length;
    if (filled === N*N && isEnd(cell.x, cell.y)){
      status.clear=true;
    } else if (filled === N*N && !isEnd(cell.x, cell.y)){
      status.fail=true;
    }
    updateTopbar();
    draw();
  }

  function endDrag(){
    dragging=false;
  }

  function draw(){
    ctx.clearRect(0,0,canvas.width, canvas.height);
    const size = Math.min(canvas.width, canvas.height) * 0.86;
    const ox = (canvas.width - size)/2;
    const oy = (canvas.height - size)/2;
    const cs = size / N;

    // grid
    for (let y=0;y<N;y++){
      for (let x=0;x<N;x++){
        const x0 = ox + x*cs;
        const y0 = oy + y*cs;
        ctx.fillStyle = visited[y][x] ? 'rgba(93,214,255,.18)' : 'rgba(255,255,255,.04)';
        ctx.fillRect(x0,y0,cs,cs);
        ctx.strokeStyle = 'rgba(255,255,255,.12)';
        ctx.strokeRect(x0+0.5,y0+0.5,cs-1,cs-1);

        if (isStart(x,y) || isEnd(x,y)){
          ctx.fillStyle = isStart(x,y) ? 'rgba(99,255,155,.95)' : 'rgba(255,93,122,.92)';
          ctx.beginPath();
          ctx.arc(x0+cs/2,y0+cs/2,cs*0.20,0,Math.PI*2);
          ctx.fill();
        }
      }
    }

    // draw path lines (approx by checking visited order using puzzle.path if user followed)
    // We'll draw a simple polyline based on visited cells discovered via BFS from start following adjacency of visited cells.
    const pts = [];
    if (visited[puzzle.start[1]][puzzle.start[0]]){
      // follow from start deterministically by always taking the next unvisited neighbor path order based on user's progress
      let cur = {x:puzzle.start[0], y:puzzle.start[1]};
      const seen = new Set([`${cur.x},${cur.y}`]);
      pts.push(cur);
      while(true){
        const neigh = [
          {x:cur.x+1,y:cur.y},{x:cur.x-1,y:cur.y},{x:cur.x,y:cur.y+1},{x:cur.x,y:cur.y-1}
        ].filter(n => n.x>=0&&n.y>=0&&n.x<N&&n.y<N && visited[n.y][n.x] && !seen.has(`${n.x},${n.y}`));
        if (neigh.length===0) break;
        // pick one; if multiple, pick the one closer to current end (just to look nice)
        neigh.sort((a,b)=> (Math.abs(a.x-current?.x||0)+Math.abs(a.y-current?.y||0)) - (Math.abs(b.x-current?.x||0)+Math.abs(b.y-current?.y||0)));
        cur = neigh[0];
        seen.add(`${cur.x},${cur.y}`);
        pts.push(cur);
      }
    }

    if (pts.length>1){
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = Math.max(3, cs*0.08);
      ctx.lineCap='round'; ctx.lineJoin='round';
      ctx.beginPath();
      for (let i=0;i<pts.length;i++){
        const p = pts[i];
        const x = ox + p.x*cs + cs/2;
        const y = oy + p.y*cs + cs/2;
        if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
      }
      ctx.stroke();
    }

    if (status.clear || status.fail){
      ctx.fillStyle='rgba(0,0,0,.55)';
      ctx.fillRect(0,0,canvas.width, canvas.height);
      ctx.fillStyle='white';
      ctx.font='bold 44px system-ui';
      ctx.textAlign='center';
      ctx.fillText(status.clear?'CLEAR!':'MISS', canvas.width/2, canvas.height/2);
      ctx.font='16px system-ui';
      ctx.fillText('Rキー or Restartで再挑戦', canvas.width/2, canvas.height/2 + 34);
    }
  }

  function pointerPos(ev){
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  canvas.addEventListener('pointerdown', (ev)=>{
    canvas.setPointerCapture(ev.pointerId);
    const p = pointerPos(ev);
    const cell = cellFromPos(p.x, p.y);
    startAt(cell);
  });
  canvas.addEventListener('pointermove', (ev)=>{
    const p = pointerPos(ev);
    const cell = cellFromPos(p.x, p.y);
    if (cell) tryMoveTo(cell);
  });
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (e)=>{
    if (e.key.toLowerCase()==='r') reset();
  });

  reset();
})();
