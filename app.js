// Sổ tay quán ngon: lưu quán ăn ngon và quán muốn thử, dữ liệu nằm trong localStorage.
(() => {
  const KEY = 'so-tay-quan-ngon.v1';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const HIDDEN_KEY = 'so-tay-quan-ngon.hidden.v1';
  let mine = load();          // quán thêm/sửa trên máy này
  let shared = [];            // quán trong file data/quan.json của kho
  let hidden = loadHidden();  // id quán chung mà máy này đã xoá
  let places = [];            // danh sách hiển thị = chung + riêng
  rebuild();
  let state = { status: 'all', q: '', type: '', area: '', sort: 'new', view: 'list' };
  let editingId = null;
  let formPhotos = [];
  let map = null;
  let markers = null;

  // ---------- Lưu trữ ----------
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  }
  function loadHidden() {
    try { return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY)) || []); } catch { return new Set(); }
  }
  // Gộp quán chung với quán trên máy; bản trên máy (đã sửa) thắng bản chung cùng id
  function rebuild() {
    const byId = new Map();
    for (const p of shared) if (!hidden.has(p.id)) byId.set(p.id, { ...p, shared: true });
    for (const p of mine) byId.set(p.id, { ...byId.get(p.id), ...p });
    places = [...byId.values()];
  }
  async function loadShared() {
    try {
      const res = await fetch('data/quan.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.places;
      shared = (list || []).filter((p) => p && p.id && p.name).map((p, i) => ({
        status: 'loved', photos: [], createdAt: (Date.parse(p.addedAt || '') || 0) + i, ...p,
        lat: p.lat ?? null, lng: p.lng ?? null,
      }));
      rebuild();
      render();
    } catch { /* mở bằng file:// hoặc mất mạng: chỉ dùng dữ liệu trên máy */ }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(mine));
      localStorage.setItem(HIDDEN_KEY, JSON.stringify([...hidden]));
      rebuild();
      return true;
    } catch (e) {
      toast('Bộ nhớ trình duyệt đầy. Sếp bớt ảnh hoặc xuất file sao lưu nhé.');
      return false;
    }
  }

  // ---------- Tiện ích ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  // Hỗ trợ điểm lẻ như 4.5: hiện 4 sao đặc, 1 sao rỗng và số điểm
  const stars = (n) => {
    const full = Math.floor(n);
    const s = '★'.repeat(full) + '☆'.repeat(5 - full);
    return n % 1 ? `${s} ${String(n).replace('.', ',')}` : s;
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.add('hidden'), 2600);
  }

  // Lấy toạ độ từ link Google Maps dạng dài (link rút gọn maps.app.goo.gl không đọc được)
  function coordsFromUrl(url) {
    if (!url) return null;
    const pats = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),(-?\d+\.\d+)/, /[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/];
    for (const p of pats) {
      const m = decodeURIComponent(url).match(p);
      if (m) return { lat: +m[1], lng: +m[2] };
    }
    return null;
  }

  function mapsLink(p) {
    if (safeUrl(p.maps)) return p.maps;
    if (p.lat != null && p.lng != null) return `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
    const q = [p.name, p.address, p.area].filter(Boolean).join(', ');
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  }

  // Thu nhỏ ảnh để tiết kiệm bộ nhớ
  function resizeImage(file, max = 900, quality = 0.72) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  // ---------- Lọc & hiển thị ----------
  function filtered() {
    const q = norm(state.q);
    let list = places.filter((p) =>
      (state.status === 'all' || p.status === state.status) &&
      (!state.type || p.type === state.type) &&
      (!state.area || p.area === state.area) &&
      (!q || norm([p.name, p.type, p.area, p.address, p.dishes, p.note, ...(p.branches || []).map((b) => `${b.name} ${b.address} ${b.city}`)].join(' ')).includes(q))
    );
    if (state.sort === 'rating') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (state.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    else list.sort((a, b) => b.createdAt - a.createdAt);
    return list;
  }

  function uniq(field) {
    return [...new Set(places.map((p) => p[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  }

  function typeIcon(t) {
    const n = norm(t);
    const icons = [['an dem', '🌙'], ['fine dining', '🍷'], ['steak', '🥩'], ['an vat', '🍢'], ['banh ngot', '🧁'], ['ngan', '🦆'], ['bun dau', '🍱'], ['ga ran', '🍗'], ['pho', '🍜'], ['bun', '🍜'], ['mi', '🍜'], ['ca phe', '☕'], ['cafe', '☕'], ['coffee', '☕'], ['tra', '🧋'], ['lau', '🍲'], ['oc', '🐚'], ['hai san', '🦐'], ['nuong', '🥩'], ['pizza', '🍕'], ['banh', '🥖'], ['com', '🍚'], ['kem', '🍦'], ['chay', '🥗']];
    if (/^my\b/.test(n)) return '🍜';
    return (icons.find(([k]) => n.includes(k)) || [, '🍽️'])[1];
  }

  function fillOptions() {
    const types = uniq('type');
    if ($('#type-chips')) $('#type-chips').innerHTML = ['', ...types].map((t) =>
      `<button class="chip${t === state.type ? ' active' : ''}" data-type="${esc(t)}">${t ? `${typeIcon(t)} ${esc(t)}` : '🍴 Mọi món'}</button>`).join('');
    $('#types').innerHTML = types.map((v) => `<option value="${esc(v)}">`).join('');
    for (const [field, sel, dl, label] of [['area', '#f-area', '#areas', 'Mọi khu vực']]) {
      const vals = uniq(field);
      const el = $(sel);
      el.innerHTML = `<option value="">${label}</option>` + vals.map((v) => `<option${v === state[field] ? ' selected' : ''}>${esc(v)}</option>`).join('');
      $(dl).innerHTML = vals.map((v) => `<option value="${esc(v)}">`).join('');
    }
  }

  function cardHtml(p) {
    const cover = p.photos?.[0]
      ? `<img src="${p.photos[0]}" alt="" loading="lazy" />`
      : `<div class="ph">${p.status === 'wish' ? '🔖' : '🍽️'}</div>`;
    const badge = p.status === 'wish' ? '<span class="badge wish">Muốn thử</span>' : '<span class="badge">Đã ăn, ngon</span>';
    return `<article class="card" data-id="${p.id}">
      ${cover}
      <div class="body">
        <div>${badge}</div>
        <h3>${esc(p.name)}</h3>
        ${p.rating ? `<div class="star-line">${stars(p.rating)}</div>` : ''}
        <div class="meta">${esc([p.type, p.area, p.price, p.branches?.length ? `${p.branches.length} cơ sở` : ''].filter(Boolean).join(' · '))}</div>
        ${p.dishes ? `<div class="meta">👉 ${esc(p.dishes)}</div>` : ''}
      </div>
    </article>`;
  }

  function render() {
    fillOptions();
    const list = filtered();
    $('#cards').innerHTML = list.map(cardHtml).join('');
    $('#empty').classList.toggle('hidden', places.length > 0);
    $('#count').textContent = places.length
      ? `${list.length} / ${places.length} quán`
      : '';
    if (state.view === 'map') renderMap(list);
  }

  // ---------- Bản đồ ----------
  function renderMap(list) {
    if (typeof L === 'undefined') { toast('Không tải được bản đồ, sếp kiểm tra mạng nhé.'); return; }
    if (!map) {
      map = L.map('map').setView([16.05, 106.5], 5);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '&copy; OpenStreetMap',
      }).addTo(map);
      markers = L.layerGroup().addTo(map);
    }
    setTimeout(() => map.invalidateSize(), 50);
    markers.clearLayers();
    const pts = [];
    for (const p of list) {
      if (p.lat == null || p.lng == null) continue;
      const icon = L.divIcon({ className: '', html: `<div style="font-size:26px;transform:translate(-50%,-90%)">${p.status === 'wish' ? '🔖' : '📍'}</div>` });
      const m = L.marker([p.lat, p.lng], { icon }).addTo(markers);
      m.bindPopup(`<b>${esc(p.name)}</b><br>${p.rating ? stars(p.rating) + '<br>' : ''}${esc(p.type || '')}<br><a href="#" data-open="${p.id}">Xem chi tiết</a>`);
      pts.push([p.lat, p.lng]);
    }
    if (pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 15 });
  }

  // ---------- Form ----------
  function setStars(n) {
    $('#form').rating.value = n;
    $$('#stars button').forEach((b, i) => b.classList.toggle('on', i < Math.floor(n)));
  }

  function renderPhotoPreview() {
    $('#photo-preview').innerHTML = formPhotos.map((src, i) =>
      `<div class="ph-item"><img src="${src}" alt="" /><button type="button" class="x" data-i="${i}">✕</button></div>`).join('');
  }

  function openForm(p = null, preset = {}) {
    const f = $('#form');
    f.reset();
    editingId = p?.id || null;
    $('#form-title').textContent = p ? 'Sửa quán' : 'Thêm quán';
    $('#btn-delete').classList.toggle('hidden', !p);
    const data = { status: 'loved', ...preset, ...(p || {}) };
    for (const k of ['name', 'type', 'area', 'address', 'maps', 'lat', 'lng', 'dishes', 'price', 'hours', 'note']) {
      f[k].value = data[k] ?? '';
    }
    $$('input[name=status]', f).forEach((r) => (r.checked = r.value === data.status));
    setStars(data.rating || 0);
    formPhotos = [...(data.photos || [])];
    renderPhotoPreview();
    $('#dlg-form').showModal();
  }

  function readForm() {
    const f = $('#form');
    const num = (v) => (v === '' || isNaN(+v) ? null : +v);
    let lat = num(f.lat.value.trim().replace(',', '.'));
    let lng = num(f.lng.value.trim().replace(',', '.'));
    if ((lat == null || lng == null) && f.maps.value) {
      const c = coordsFromUrl(f.maps.value);
      if (c) ({ lat, lng } = c);
    }
    return {
      name: f.name.value.trim(),
      status: $('input[name=status]:checked', f).value,
      type: f.type.value.trim(),
      area: f.area.value.trim(),
      address: f.address.value.trim(),
      maps: f.maps.value.trim(),
      lat, lng,
      rating: +f.rating.value || 0,
      dishes: f.dishes.value.trim(),
      price: f.price.value.trim(),
      hours: f.hours.value.trim(),
      note: f.note.value.trim(),
      photos: formPhotos,
    };
  }

  // ---------- Chi tiết ----------
  function openDetail(id) {
    const p = places.find((x) => x.id === id);
    if (!p) return;
    const rows = [
      ['Trạng thái', p.status === 'wish' ? '🔖 Muốn thử' : '😋 Đã ăn, ngon'],
      ['Điểm', p.rating ? stars(p.rating) : ''],
      ['Loại món', p.type], ['Khu vực', p.area], ['Địa chỉ', p.address],
      ['Món nên gọi', p.dishes], ['Giá', p.price], ['Giờ mở', p.hours], ['Ghi chú', p.note],
    ].filter(([, v]) => v);
    $('#detail').innerHTML = `
      ${p.photos?.length ? `<div class="gallery">${p.photos.map((s) => `<img src="${s}" alt="" />`).join('')}</div>` : ''}
      ${p.photoCredit ? `<p class="muted small">Nguồn ảnh: ${esc(p.photoCredit)}</p>` : ''}
      <h2>${esc(p.name)}</h2>
      <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${branchesHtml(p)}
      <div class="detail-actions">
        <a class="button primary" href="${esc(mapsLink(p))}" target="_blank" rel="noopener">🧭 Chỉ đường</a>
        ${p.status === 'wish' ? '<button class="ghost" data-act="tried">✅ Đã thử, ngon!</button>' : ''}
        <button class="ghost" data-act="edit">✏️ Sửa</button>
        <span class="spacer"></span>
        <button class="ghost" data-act="close">Đóng</button>
      </div>`;
    $('#detail').dataset.id = id;
    $('#dlg-detail').showModal();
  }

  // Danh sách cơ sở của chuỗi quán, nhóm theo thành phố
  function branchesHtml(p) {
    if (!p.branches?.length) return '';
    const groups = new Map();
    for (const b of p.branches) {
      const c = b.city || 'Khác';
      if (!groups.has(c)) groups.set(c, []);
      groups.get(c).push(b);
    }
    return `<details class="branches" open><summary><b>Các cơ sở (${p.branches.length})</b></summary>
      ${[...groups].map(([city, list]) => `<h4>${esc(city)} (${list.length})</h4><ul>${list.map((b) => {
        const q = encodeURIComponent(`${p.name} ${b.address}`);
        return `<li><a href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">${esc(b.name || b.address)}</a><br><span class="muted small">${esc(b.address)}</span></li>`;
      }).join('')}</ul>`).join('')}
    </details>`;
  }

  // ---------- Hôm nay ăn gì ----------
  function randomPick() {
    const pool = filtered().filter((p) => p.status === 'loved');
    const list = pool.length ? pool : filtered();
    if (!list.length) { toast('Chưa có quán nào để chọn, sếp thêm quán trước nhé.'); return; }
    const p = list[Math.floor(Math.random() * list.length)];
    openDetail(p.id);
    $('#detail').insertAdjacentHTML('afterbegin', `<div class="random-pick"><div class="big">🎲</div><p class="muted">Hôm nay ăn quán này nhé sếp!</p></div>`);
    $('.detail-actions', $('#detail')).insertAdjacentHTML('afterbegin', '<button class="ghost" data-act="reroll">🎲 Chọn lại</button>');
  }

  // ---------- Sự kiện ----------
  $$('.tab').forEach((b) => b.addEventListener('click', () => {
    state.view = b.dataset.view;
    $$('.tab').forEach((x) => x.classList.toggle('active', x === b));
    $('#view-list').classList.toggle('hidden', state.view !== 'list');
    $('#view-map').classList.toggle('hidden', state.view !== 'map');
    render();
  }));

  $$('#status-chips .chip').forEach((b) => b.addEventListener('click', () => {
    state.status = b.dataset.status;
    $$('#status-chips .chip').forEach((x) => x.classList.toggle('active', x === b));
    render();
  }));

  $('#q').addEventListener('input', (e) => { state.q = e.target.value; render(); });
  $('#type-chips')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-type]');
    if (b) { state.type = b.dataset.type; render(); }
  });
  $('#f-area').addEventListener('change', (e) => { state.area = e.target.value; render(); });
  $('#f-sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });

  $('#cards').addEventListener('click', (e) => {
    const c = e.target.closest('.card');
    if (c) openDetail(c.dataset.id);
  });
  $('#map').addEventListener('click', (e) => {
    const a = e.target.closest('[data-open]');
    if (a) { e.preventDefault(); openDetail(a.dataset.open); }
  });

  $('#btn-add').addEventListener('click', () => openForm(null, state.status === 'wish' ? { status: 'wish' } : {}));
  $('#btn-random').addEventListener('click', randomPick);
  $('#btn-cancel').addEventListener('click', () => $('#dlg-form').close());

  $('#stars').innerHTML = [1, 2, 3, 4, 5].map((n) => `<button type="button" data-n="${n}">★</button>`).join('');
  $('#stars').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const n = +b.dataset.n;
    setStars(+$('#form').rating.value === n ? 0 : n);
  });

  $('#form').maps.addEventListener('change', (e) => {
    const c = coordsFromUrl(e.target.value);
    const f = $('#form');
    if (c && !f.lat.value && !f.lng.value) { f.lat.value = c.lat; f.lng.value = c.lng; toast('Đã lấy toạ độ từ link.'); }
  });

  $('#btn-geo').addEventListener('click', () => {
    if (!navigator.geolocation) return toast('Máy không hỗ trợ định vị.');
    toast('Đang lấy vị trí…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const f = $('#form');
        f.lat.value = pos.coords.latitude.toFixed(6);
        f.lng.value = pos.coords.longitude.toFixed(6);
        toast('Đã lấy vị trí hiện tại.');
      },
      () => toast('Không lấy được vị trí. Sếp kiểm tra quyền định vị nhé.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  $('#photo-input').addEventListener('change', async (e) => {
    for (const file of e.target.files) {
      try { formPhotos.push(await resizeImage(file)); } catch { toast('Không đọc được ảnh.'); }
    }
    e.target.value = '';
    renderPhotoPreview();
  });
  $('#photo-preview').addEventListener('click', (e) => {
    const x = e.target.closest('.x');
    if (x) { formPhotos.splice(+x.dataset.i, 1); renderPhotoPreview(); }
  });

  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    const data = readForm();
    if (!data.name) return;
    const before = JSON.stringify(mine);
    if (editingId) {
      const i = mine.findIndex((p) => p.id === editingId);
      const base = places.find((p) => p.id === editingId);
      const { shared: _s, ...rest } = { ...base, ...data, updatedAt: Date.now() };
      if (i >= 0) mine[i] = rest; else mine.push(rest);
    } else {
      mine.push({ id: uid(), createdAt: Date.now(), ...data });
    }
    if (!save()) { mine = JSON.parse(before); rebuild(); return; }
    $('#dlg-form').close();
    toast(editingId ? 'Đã cập nhật.' : 'Đã lưu quán mới.');
    render();
  });

  $('#btn-delete').addEventListener('click', () => {
    if (!editingId) return;
    const p = places.find((x) => x.id === editingId);
    if (!confirm(`Xoá "${p.name}"?`)) return;
    mine = mine.filter((x) => x.id !== editingId);
    if (shared.some((x) => x.id === editingId)) hidden.add(editingId);
    save();
    $('#dlg-form').close();
    toast('Đã xoá.');
    render();
  });

  $('#detail').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    const id = $('#detail').dataset.id;
    if (!act) return;
    if (act === 'close') $('#dlg-detail').close();
    if (act === 'edit') { $('#dlg-detail').close(); openForm(places.find((p) => p.id === id)); }
    if (act === 'reroll') { $('#dlg-detail').close(); randomPick(); }
    if (act === 'tried') {
      $('#dlg-detail').close();
      openForm({ ...places.find((p) => p.id === id), status: 'loved' });
      toast('Sếp chấm điểm và ghi món ngon nhé.');
    }
  });

  // Bấm ra ngoài để đóng hộp thoại
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

  // ---------- Sao lưu ----------
  $('#btn-menu').addEventListener('click', () => $('#dlg-menu').showModal());
  $('#btn-close-menu').addEventListener('click', () => $('#dlg-menu').close());
  $('#btn-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: 'so-tay-quan-ngon', version: 1, places }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `so-tay-quan-ngon-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $('#import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const incoming = Array.isArray(data) ? data : data.places;
      if (!Array.isArray(incoming)) throw new Error();
      const ids = new Set(places.map((p) => p.id));
      const added = incoming.filter((p) => p && p.name && !ids.has(p.id)).map((p) => ({ id: p.id || uid(), createdAt: p.createdAt || Date.now(), ...p }));
      mine.push(...added);
      save();
      render();
      toast(`Đã nhập ${added.length} quán.`);
      $('#dlg-menu').close();
    } catch {
      toast('File không hợp lệ.');
    }
    e.target.value = '';
  });

  render();
  loadShared();
})();
