    // 状態管理＆データ定義
    let _isLoading = false; // autoSave をロード中に抑制するフラグ
    const tileIds = ['rw', 'rh', 'tw', 'th', 'mj', 'customShift', 'loss', 'box', 'h_h', 'h_box', 'door', 'cw', 'ch'];
    const stairsIds = ['s_width', 's_steps', 's_tread', 's_riser', 's_sheet', 's_nose', 's_cut_mode', 's_sasara_steps', 's_sasara_strips'];
    const planIds = ['p_tw', 'p_th', 'p_mj', 'p_wall'];
    const toolsIds = ['t_heibei', 't_tsubo', 't_jo', 't_tape_len', 't_tape_roll', 't_bond_area', 't_bond_temp', 't_bond_type', 't_est_area', 't_est_mat', 't_est_work', 't_est_other', 't_shape_type', 't_w_stair', 't_w_type'];

    let st = { rw: 4530, rh: 3340, tw: 600, th: 150, mj: 0, ox: 0, oy: 0, sc: 1, mode: 'ichimatsu', x_m: 'wari', y_m: 'wari', shiftIdx: 0, pattern: 'normal', loss: 5, box: 20, h_h: 60, h_box: 25, door: 800, cw: 0, ch: 0, detail: false };
    const shiftModes = [ { id: '1/2', label: '1/2(馬)' }, { id: '1/3', label: '1/3ずらし' }, { id: '1/4', label: '1/4ずらし' }, { id: 'custom', label: '任意(指定)' }, { id: 'random', label: '乱貼り' }, { id: 'none', label: 'ずらし無' } ];

    let p_rooms = []; let p_id_cnt = 1; let p_mode = 'room'; let p_sel = null; let p_ox = 0, p_oy = 0; let p_dragging = false;

    // 人工計算用のデータ
    const n_defaultMats = [
        { name: '塩ビタイル', pace: 35 },
        { name: '長尺シート', pace: 25 },
        { name: 'CF・クッション', pace: 50 },
        { name: 'タイルカーペット', pace: 80 }
    ];
    let n_customMats = [];

    // 画面切り替え
    function openMode(mode) {
        ['home-screen', 'app-tile', 'app-stairs', 'app-plan', 'app-tools', 'app-saves', 'app-photo', 'app-ninku'].forEach(id => document.getElementById(id).style.display = 'none');

        if(mode === 'tile') { document.getElementById('app-tile').style.display = 'flex'; draw(); }
        else if(mode === 'stairs') { document.getElementById('app-stairs').style.display = 'flex'; calcStairs(); }
        else if(mode === 'plan') { document.getElementById('app-plan').style.display = 'flex'; drawPlan(); }
        else if(mode === 'ninku') { document.getElementById('app-ninku').style.display = 'flex'; if(document.querySelectorAll('.ninku-row').length===0) addNinkuRow(); }
        else if(mode === 'tools') { document.getElementById('app-tools').style.display = 'flex'; }
        else if(mode === 'saves') { document.getElementById('app-saves').style.display = 'flex'; renderSaves(); }
        else if(mode === 'photo') { document.getElementById('app-photo').style.display = 'flex'; resizePhotoCvs(); }
    }
    function goHome() {
        ['home-screen', 'app-tile', 'app-stairs', 'app-plan', 'app-tools', 'app-saves', 'app-photo', 'app-ninku'].forEach(id => document.getElementById(id).style.display = 'none');
        document.getElementById('home-screen').style.display = 'flex';
    }

    // ==========================================
    // データ保存・読み込みロジック
    // ==========================================
    function getTileState() { return { inputs: tileIds.reduce((acc, id) => ({...acc, [id]: document.getElementById(id).value}), {}), st: st }; }
    function setTileState(data) { if(!data) return; tileIds.forEach(id => { if(data.inputs[id] !== undefined) document.getElementById(id).value = data.inputs[id]; }); st = data.st || st; updateBtns(); apply(); }
    function getStairsState() { let odori = []; document.querySelectorAll('.odori-row').forEach(row => { odori.push({ m: row.querySelector('.o_m').value, qty: row.querySelector('.o_qty').value, memo: row.querySelector('.o_memo').value }); }); return { inputs: stairsIds.reduce((acc, id) => ({...acc, [id]: document.getElementById(id).value}), {}), odori: odori }; }
    function setStairsState(data) { if(!data) return; stairsIds.forEach(id => { if(data.inputs[id] !== undefined) document.getElementById(id).value = data.inputs[id]; }); const list = document.getElementById('odori-list'); list.innerHTML = ''; if(data.odori && data.odori.length > 0) { data.odori.forEach(o => addOdori(o.m, o.qty, o.memo)); } else { addOdori(); } calcStairs(); }
    function getPlanState() { return { inputs: planIds.reduce((acc, id) => ({...acc, [id]: document.getElementById(id).value}), {}), rooms: p_rooms, ox: p_ox, oy: p_oy, id_cnt: p_id_cnt }; }
    function setPlanState(data) { if(!data) return; planIds.forEach(id => { if(data.inputs[id] !== undefined) document.getElementById(id).value = data.inputs[id]; }); p_rooms = data.rooms || []; p_ox = data.ox || 0; p_oy = data.oy || 0; p_id_cnt = data.id_cnt || 1; p_sel = null; drawPlan(); }
    function getToolsState() {
        let cuts = []; document.querySelectorAll('.cut-row').forEach(row => { cuts.push({ len: row.querySelector('.c_len').value, qty: row.querySelector('.c_qty').value }); });
        let stocks = []; document.querySelectorAll('.stock-row').forEach(row => { stocks.push({ len: row.querySelector('.s_len').value, qty: row.querySelector('.s_qty').value }); });
        let shapeInputs = {}; document.querySelectorAll('#shape-inputs input').forEach(inp => shapeInputs[inp.id] = inp.value);
        return { inputs: toolsIds.reduce((acc, id) => { let el = document.getElementById(id); if(el) acc[id] = el.value; return acc; }, {}), cuts: cuts, stocks: stocks, shapeInputs: shapeInputs };
    }
    function setToolsState(data) {
        if(!data) return; toolsIds.forEach(id => { let el = document.getElementById(id); if(el && data.inputs && data.inputs[id] !== undefined) el.value = data.inputs[id]; });
        const cutList = document.getElementById('cut-list'); cutList.innerHTML = ''; if(data.cuts && data.cuts.length > 0) { data.cuts.forEach(c => addCutRow(c.len, c.qty)); } else { addCutRow(); }
        const stockList = document.getElementById('stock-list'); stockList.innerHTML = ''; if(data.stocks && data.stocks.length > 0) { data.stocks.forEach(s => addStockRow(s.len, s.qty)); } else { addStockRow(); }
        changeShapeUI(); if(data.shapeInputs) { for(let id in data.shapeInputs) { let el = document.getElementById(id); if(el) el.value = data.shapeInputs[id]; } }
        calcTape(); calcBondNavi(); calcEst(); calcCut(); calcShape(); calcWinder();
    }
    function getNinkuState() {
        let rows = []; document.querySelectorAll('.ninku-row').forEach(row => { rows.push({ mat: row.querySelector('.n_mat').value, pace: row.querySelector('.n_pace').value, area: row.querySelector('.n_area').value }); }); return { rows: rows, workers: document.getElementById('n_workers').value, customMats: n_customMats };
    }
    function setNinkuState(data) {
        if(!data) return; n_customMats = data.customMats || []; renderPresetManagerList(); document.getElementById('n_workers').value = data.workers || 1;
        const list = document.getElementById('ninku-list'); list.innerHTML = '';
        if(data.rows && data.rows.length > 0) {
            data.rows.forEach(r => {
                let name = r.mat;
                // 古いバージョンのセーブデータ対応
                if(name === 'custom' || !isNaN(name)) {
                    let p = Number(r.pace);
                    let found = n_defaultMats.find(m => m.pace === p) || n_customMats.find(m => m.pace === p);
                    name = found ? found.name : '';
                }
                addNinkuRow(name, r.pace, r.area);
            });
        } else { addNinkuRow(); }
        calcNinkuTotal();
    }

    function autoSave() { if (_isLoading) return; try { const data = { tile: getTileState(), stairs: getStairsState(), plan: getPlanState(), tools: getToolsState(), ninku: getNinkuState() }; localStorage.setItem('floorpro_autosave', JSON.stringify(data)); } catch(e) {} }
    function loadAutoSave() { _isLoading = true; try { const json = localStorage.getItem('floorpro_autosave'); if(json) { const data = JSON.parse(json); if(data.tile) setTileState(data.tile); if(data.stairs) setStairsState(data.stairs); if(data.plan) setPlanState(data.plan); if(data.tools) setToolsState(data.tools); if(data.ninku) setNinkuState(data.ninku); } else { addOdori(); addStockRow(9000, 1); addCutRow(); changeShapeUI(); addNinkuRow(); calcWinder(); calcTape(); calcBondNavi(); calcEst(); } } catch(e) { addOdori(); addStockRow(9000, 1); addCutRow(); changeShapeUI(); addNinkuRow(); calcWinder(); calcTape(); calcBondNavi(); calcEst(); } finally { _isLoading = false; autoSave(); } }

    function saveProject(mode) {
        let name = prompt("保存する現場名を入力してください\n例: 鈴木邸 1Fリビング");
        if(!name) return;
        let data = {}, modeName = "";
        if(mode === 'tile') { data = getTileState(); modeName = "🔲 タイル割付"; }
        if(mode === 'stairs') { data = getStairsState(); modeName = "🪜 階段・長尺"; }
        if(mode === 'plan') { data = getPlanState(); modeName = "📐 複数部屋図面"; }
        if(mode === 'ninku') { data = getNinkuState(); modeName = "👷‍♂️ 人工計算"; }
        try {
            let saves = JSON.parse(localStorage.getItem('floorpro_projects') || '[]');
            saves.unshift({ id: Date.now(), name: name, mode: mode, modeName: modeName, date: new Date().toLocaleString('ja-JP', {month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit'}), data: data });
            localStorage.setItem('floorpro_projects', JSON.stringify(saves));
            alert(`「${name}」を保存しました！`);
        } catch(e) {
            alert("保存容量が一杯です。不要なデータを削除するか、バックアップを作成して容量を空けてください。");
        }
    }

    function renderSaves() {
        const list = document.getElementById('saves-list');
        try {
            let saves = JSON.parse(localStorage.getItem('floorpro_projects') || '[]');
            if(saves.length === 0) { list.innerHTML = '<div style="text-align:center; margin-top:50px; color:#94a3b8; font-weight:bold;">保存されたデータはありません</div>'; return; }
            list.innerHTML = saves.map(s => ` <div class="card" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"> <div> <div style="font-size:16px; font-weight:bold; color:#1e293b;">${s.name}</div> <div style="font-size:12px; color:#64748b; margin-top:4px;">${s.modeName} | ${s.date}</div> </div> <div style="display:flex; gap:8px;"> <button onclick="loadProject(${s.id})" style="background:#007aff; color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:bold; box-shadow:0 2px 4px rgba(0,0,0,0.1);">開く</button> <button onclick="deleteProject(${s.id})" style="background:#ef4444; color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:bold; box-shadow:0 2px 4px rgba(0,0,0,0.1);">削除</button> </div> </div> `).join('');
        } catch(e) { list.innerHTML = 'エラーが発生しました'; }
    }
    function loadProject(id) { let saves = JSON.parse(localStorage.getItem('floorpro_projects') || '[]'); let s = saves.find(x => x.id === id); if(!s) return; if(s.mode === 'tile') setTileState(s.data); if(s.mode === 'stairs') setStairsState(s.data); if(s.mode === 'plan') setPlanState(s.data); if(s.mode === 'ninku') setNinkuState(s.data); openMode(s.mode); alert(`「${s.name}」を読み込みました`); }
    function deleteProject(id) { if(!confirm("このデータを削除してもよろしいですか？")) return; let saves = JSON.parse(localStorage.getItem('floorpro_projects') || '[]'); saves = saves.filter(x => x.id !== id); localStorage.setItem('floorpro_projects', JSON.stringify(saves)); renderSaves(); }


    // ==========================================
    // 階段・長尺シート ロジック
    // ==========================================
    function addOdori(m = '', qty = 1, memo = '') {
        const list = document.getElementById('odori-list');
        const row = document.createElement('div');
        row.className = 'odori-row';
        row.style.cssText = 'display:grid; grid-template-columns:1fr 0.6fr 1.5fr 30px; gap:8px; margin-bottom:8px; align-items:end;';
        row.innerHTML = `<div class="st-box"><label>長さ (m)</label><input type="number" class="o_m" placeholder="例:1.82" step="0.01" value="${m}" oninput="calcStairs(); autoSave();"></div><div class="st-box"><label>本数</label><input type="number" class="o_qty" value="${qty}" min="1" oninput="calcStairs(); autoSave();"></div><div class="st-box"><label>メモ</label><input type="text" class="o_memo" placeholder="例:踊り場1F" value="${memo}" oninput="autoSave();"></div><button onclick="this.parentElement.remove(); calcStairs(); autoSave();" style="background:#ef4444; color:white; border:none; border-radius:4px; height:32px; margin-bottom:1px; font-weight:bold;">✕</button>`;
        list.appendChild(row);
        calcStairs();
    }

    function calcStairs() {
        const width    = Number(document.getElementById('s_width').value)        || 0;
        const steps    = Number(document.getElementById('s_steps').value)        || 0;
        const tread    = Number(document.getElementById('s_tread').value)        || 0;
        const riser    = Number(document.getElementById('s_riser').value)        || 0;
        const sheetW   = Number(document.getElementById('s_sheet').value)        || 1840;
        const noseLen  = Number(document.getElementById('s_nose').value)         || 2000;
        const cutMode  = document.getElementById('s_cut_mode').value;
        const sasaraSteps  = Number(document.getElementById('s_sasara_steps').value)  || 1;
        const sasaraStrips = Number(document.getElementById('s_sasara_strips').value) || 1;

        const stepDepth = tread + riser; // 踏み面 + 蹴込み (mm)
        const MAX_ROLL  = 9000;          // 1本あたり最大9m (mm単位)
        let stairSheetM = 0;
        let danDetail   = '-';

        const rollsToText = lines => lines.length > 0 ? lines.join(' ＋ ') : '-';

        // 段数をN等分し、各ピースの長さを返すヘルパー
        // 余りが出る場合は先頭ピースに1段ずつ振り分けて均等化
        function splitSteps(totalSteps, N, depth) {
            const base  = Math.floor(totalSteps / N);
            const extra = totalSteps % N; // 先頭 extra 本は (base+1)段
            const lines = [];
            if (extra > 0)          lines.push(`${((base + 1) * depth / 1000).toFixed(2)}m × ${extra}本`);
            if (N - extra > 0)      lines.push(`${(base * depth / 1000).toFixed(2)}m × ${N - extra}本`);
            return lines;
        }

        if (cutMode === 'nagate') {
            stairSheetM = (steps * stepDepth) / 1000;
            if (steps > 0 && stepDepth > 0) {
                const N     = Math.max(1, Math.ceil(steps * stepDepth / MAX_ROLL));
                danDetail   = rollsToText(splitSteps(steps, N, stepDepth));
            }
        } else {
            // 横取り: シートの幅 (sheetW) から stepDepth 幅の帯を取る
            const piecesPerCut = stepDepth > 0 ? Math.floor(sheetW / stepDepth) : 0;
            if (piecesPerCut > 0 && width > 0) {
                const cutsNeeded = Math.ceil(steps / piecesPerCut);
                stairSheetM      = (cutsNeeded * width) / 1000;
                const N          = Math.max(1, Math.ceil(cutsNeeded * width / MAX_ROLL));
                danDetail        = rollsToText(splitSteps(cutsNeeded, N, width));
            } else if (stepDepth > 0) {
                danDetail = 'シート幅が不足';
            }
        }

        // 踊り場・その他の長さ → そのまま加算
        let odoriM = 0;
        let odoriLines = [];
        document.querySelectorAll('.odori-row').forEach(r => {
            const len = Number(r.querySelector('.o_m').value)   || 0;
            const qty = Number(r.querySelector('.o_qty').value)  || 0;
            const mem = r.querySelector('.o_memo').value;
            if (len > 0 && qty > 0) {
                odoriM += len * qty;
                odoriLines.push(`${mem ? mem + ': ' : ''}${len}m × ${qty}本`);
            }
        });
        const odoriDetail = odoriLines.length > 0 ? odoriLines.join(' / ') : '-';

        const totalM = stairSheetM + odoriM;
        document.getElementById('res_sheet').innerText = totalM.toFixed(2);
        document.getElementById('res_dan_detail').innerText = danDetail;
        document.getElementById('res_odori_detail').innerText = odoriDetail;

        // ノンスリップ: 1本の定尺から何本取れるか
        const piecesPerNose = width > 0 ? Math.floor(noseLen / width) : 0;
        const noseCount = piecesPerNose > 0 ? Math.ceil(steps / piecesPerNose) : steps;
        document.getElementById('res_nose').innerText = noseCount;

        // ササラ巾木: 両側分
        const stripsPerSide  = Math.ceil(steps / (sasaraSteps || 1));
        const totalStrips    = stripsPerSide * 2;
        const sasaraSheets   = Math.ceil(totalStrips / (sasaraStrips || 1));
        document.getElementById('res_sasara').innerText = sasaraSheets;

        autoSave();
    }

    function stairsCopy() {
        const sheet  = document.getElementById('res_sheet').innerText;
        const nose   = document.getElementById('res_nose').innerText;
        const sasara = document.getElementById('res_sasara').innerText;
        const dan    = document.getElementById('res_dan_detail').innerText;
        const odori  = document.getElementById('res_odori_detail').innerText;
        const text = `【階段・長尺シート 計算結果】\n長尺シート 合計: ${sheet}m\n  段:    ${dan}\n  踊り場: ${odori}\nノンスリップ: ${nose}本\nササラ巾木: ${sasara}枚`.trim();
        navigator.clipboard.writeText(text).then(() => alert('コピーしました！')).catch(() => alert('コピーに失敗しました'));
    }

    // ==========================================
    // 人工(にんく)計算 ロジック
    // ==========================================
    function getMatOptionsHTML() {
        let html = `<option value="" disabled selected>📖 リスト</option><optgroup label="一般材料">`;
        n_defaultMats.forEach(m => { html += `<option value="${m.pace}" data-name="${m.name}">${m.name} (約${m.pace}m²)</option>`; });
        html += `</optgroup>`;
        if(n_customMats.length > 0) {
            html += `<optgroup label="自分専用リスト">`;
            n_customMats.forEach(m => { html += `<option value="${m.pace}" data-name="${m.name}">${m.name} (約${m.pace}m²)</option>`; });
            html += `</optgroup>`;
        }
        return html;
    }

    function addNinkuRow(matName = '', pace = '', area = '') {
        const list = document.getElementById('ninku-list');
        const row = document.createElement('div');
        row.className = 'card ninku-row';
        row.style.cssText = 'position:relative; margin-bottom:10px; padding-top:25px;';
        row.innerHTML = `
            <button onclick="this.parentElement.remove(); calcNinkuTotal(); autoSave();" style="position:absolute; right:10px; top:10px; background:#ef4444; color:white; border:none; border-radius:4px; width:24px; height:24px; font-size:12px; font-weight:bold; display:flex; align-items:center; justify-content:center;">✕</button>
            <div class="grid-2">
                <div class="st-box" style="grid-column: span 2;">
                    <label style="display:flex; justify-content:space-between; align-items:center;">
                        <span>📝 材料名 <span style="font-weight:normal; color:#94a3b8;">(直接入力OK)</span></span>
                        <span style="color:#10b981; font-size:10px;">←右のボタンでリスト読込</span>
                    </label>
                    <div style="display:flex; gap:5px; height:34px;">
                        <input type="text" class="n_mat" placeholder="例: 塩ビタイル (廊下)" value="${matName}" oninput="autoSave();" style="flex:1; text-align:left; padding-left:10px; font-size:14px;">
                        <div style="position:relative; width:44px; height:100%; flex-shrink:0;">
                            <select class="n_preset_select" onchange="applyPresetToRow(this)" style="position:absolute; left:0; top:0; width:100%; height:100%; opacity:0; z-index:2;">
                                ${getMatOptionsHTML()}
                            </select>
                            <div style="position:absolute; left:0; top:0; width:100%; height:100%; background:#e2e8f0; border:1px solid #cbd5e1; border-radius:6px; display:flex; align-items:center; justify-content:center; z-index:1; font-size:16px; box-shadow:0 1px 2px rgba(0,0,0,0.1);">
                                📖
                            </div>
                        </div>
                    </div>
                </div>
                <div class="st-box">
                    <label>施工面積 (m²)</label>
                    <input type="number" class="n_area" placeholder="0" value="${area}" oninput="calcNinkuTotal(); autoSave();">
                </div>
                <div class="st-box">
                    <label>1日ペース (m²/日)</label>
                    <input type="number" class="n_pace" placeholder="0" value="${pace}" oninput="calcNinkuTotal(); autoSave();">
                </div>
                <div class="st-box" style="grid-column: span 2; display:flex; justify-content:flex-end;">
                    <div style="font-size:13px; text-align:right; border-top:1px dashed #cbd5e1; padding-top:5px;">この材料の小計: <span class="n_subtotal" style="font-weight:bold; color:#38bdf8; font-size:16px;">0.0</span> 人工</div>
                </div>
            </div>
        `;
        list.appendChild(row);
        calcNinkuTotal();
    }

    function applyPresetToRow(selectEl) {
        if(!selectEl.value) return;
        const row = selectEl.closest('.ninku-row');
        const nameInput = row.querySelector('.n_mat');
        const paceInput = row.querySelector('.n_pace');

        const selectedOpt = selectEl.options[selectEl.selectedIndex];
        nameInput.value = selectedOpt.dataset.name;
        paceInput.value = selectEl.value;

        selectEl.selectedIndex = 0; // セレクトボックスを📖に戻す
        calcNinkuTotal();
        autoSave();
    }

    function calcNinkuTotal() { let totalArea = 0; let totalNinku = 0; document.querySelectorAll('.ninku-row').forEach(row => { let area = Number(row.querySelector('.n_area').value) || 0; let pace = Number(row.querySelector('.n_pace').value) || 0; let subtotal = (pace > 0 && area > 0) ? (area / pace) : 0; row.querySelector('.n_subtotal').innerText = subtotal.toFixed(1); totalArea += area; totalNinku += subtotal; }); let workers = Number(document.getElementById('n_workers').value) || 1; if(workers < 1) workers = 1; document.getElementById('n_total_area').innerText = totalArea.toFixed(1); document.getElementById('res_n_total').innerText = totalNinku.toFixed(1); document.getElementById('n_lbl_workers').innerText = workers; document.getElementById('res_n_days').innerText = (totalNinku / workers).toFixed(1); }
    function togglePresetManager() { const el = document.getElementById('preset-manager'); const icon = document.getElementById('preset-toggle-icon'); if(el.style.display === 'none') { el.style.display = 'block'; icon.innerText = '▲'; renderPresetManagerList(); } else { el.style.display = 'none'; icon.innerText = '▼'; } }
    function renderPresetManagerList() {
        const list = document.getElementById('custom-preset-list');
        if(n_customMats.length === 0) { list.innerHTML = '<div style="font-size:12px; color:#94a3b8; text-align:center;">登録されていません</div>'; return; }
        list.innerHTML = n_customMats.map((m, idx) => ` <div style="display:flex; justify-content:space-between; align-items:center; background:white; padding:8px 10px; border-radius:6px; border:1px solid #cbd5e1;"> <div style="font-size:13px; font-weight:bold; color:#1e293b;">${m.name} <span style="font-weight:normal; color:#64748b;">(約${m.pace}m²)</span></div> <button onclick="delCustomPreset(${idx})" style="background:#ef4444; color:white; border:none; border-radius:4px; font-size:10px; padding:4px 8px;">削除</button> </div> `).join('');

        const optionsHTML = getMatOptionsHTML();
        document.querySelectorAll('.n_preset_select').forEach(select => {
            select.innerHTML = optionsHTML;
        });
    }
    function addCustomPreset() { let name = document.getElementById('new_pm_name').value.trim(); let pace = Number(document.getElementById('new_pm_pace').value); if(!name || !pace) { alert("材料名と目安ペースを入力してください"); return; } n_customMats.push({name: name, pace: pace}); document.getElementById('new_pm_name').value = ''; document.getElementById('new_pm_pace').value = ''; renderPresetManagerList(); autoSave(); }
    function delCustomPreset(idx) { if(confirm(`「${n_customMats[idx].name}」を削除しますか？`)) { n_customMats.splice(idx, 1); renderPresetManagerList(); autoSave(); } }

    // ==========================================
    // 写真・図面 赤ペンメモ ロジック
    // ==========================================
    const pCvs = document.getElementById('photo-cvs'), phCtx = pCvs.getContext('2d'), pWrap = document.getElementById('photo-wrap');
    let pImg = new Image(), pDrawing = false, pColor = '#ef4444', pWidth = 3; let hasPhoto = false;
    document.getElementById('photo-upload').onchange = (e) => { let file = e.target.files[0]; if(!file) return; let reader = new FileReader(); reader.onload = (event) => { pImg.onload = () => { hasPhoto = true; resizePhotoCvs(); }; pImg.src = event.target.result; }; reader.readAsDataURL(file); };
    function resizePhotoCvs() { if(!hasPhoto) { pCvs.width = pWrap.clientWidth; pCvs.height = pWrap.clientHeight; phCtx.fillStyle = '#cbd5e1'; phCtx.fillRect(0,0,pCvs.width,pCvs.height); phCtx.fillStyle = '#475569'; phCtx.font = "bold 16px sans-serif"; phCtx.textAlign = "center"; phCtx.fillText("📁 写真を開いてください", pCvs.width/2, pCvs.height/2); return; } let scale = Math.min(pWrap.clientWidth / pImg.width, pWrap.clientHeight / pImg.height); pCvs.width = pImg.width * scale; pCvs.height = pImg.height * scale; phCtx.drawImage(pImg, 0, 0, pCvs.width, pCvs.height); }
    function setPenColor(color, el) { pColor = color; document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('color-active')); el.classList.add('color-active'); }
    function clearPen() { resizePhotoCvs(); }
    const getPCrds = (e) => { const rect = pCvs.getBoundingClientRect(); const t = e.touches ? e.touches[0] : e; return { x: t.clientX - rect.left, y: t.clientY - rect.top }; };
    pCvs.onpointerdown = (e) => { if(!hasPhoto) return; pDrawing = true; phCtx.beginPath(); const pt = getPCrds(e); phCtx.moveTo(pt.x, pt.y); e.preventDefault(); };
    pCvs.onpointermove = (e) => { if(!pDrawing || !hasPhoto) return; const pt = getPCrds(e); phCtx.lineTo(pt.x, pt.y); phCtx.strokeStyle = pColor; phCtx.lineWidth = pWidth; phCtx.lineCap = 'round'; phCtx.lineJoin = 'round'; phCtx.stroke(); e.preventDefault(); };
    window.addEventListener('pointerup', () => { pDrawing = false; });
    pCvs.addEventListener('touchstart', (e) => { if(hasPhoto) e.preventDefault(); }, {passive: false}); pCvs.addEventListener('touchmove', (e) => { if(hasPhoto) e.preventDefault(); }, {passive: false});
    function savePhotoMemo() { if(!hasPhoto) { alert("写真がありません"); return; } document.getElementById('save-img').src = pCvs.toDataURL("image/jpeg", 0.9); document.getElementById('modal').style.display = 'flex'; }


    // ==========================================
    // おまけツール ロジック
    // ==========================================
    function addStockRow(len = '', qty = 1) { const list = document.getElementById('stock-list'); const row = document.createElement('div'); row.className = 'stock-row'; row.style.cssText = 'display:grid; grid-template-columns:1fr 1fr 30px; gap:8px; margin-bottom:5px; align-items:center;'; row.innerHTML = `<div class="st-box"><label>材料の長さ (mm)</label><input type="number" class="s_len" placeholder="例:9000" value="${len}" oninput="calcCut(); autoSave();"></div><div class="st-box"><label>本数</label><input type="number" class="s_qty" value="${qty}" min="1" oninput="calcCut(); autoSave();"></div><button onclick="if(document.querySelectorAll('.stock-row').length>1){this.parentElement.remove(); calcCut(); autoSave();}" style="background:#ef4444; color:white; border:none; border-radius:4px; height:32px; margin-top:14px; font-weight:bold;">✕</button>`; list.appendChild(row); calcCut(); }
    function addCutRow(len = '', qty = 1) { const list = document.getElementById('cut-list'); const row = document.createElement('div'); row.className = 'cut-row'; row.style.cssText = 'display:grid; grid-template-columns:1fr 1fr 30px; gap:8px; margin-bottom:5px; align-items:center;'; row.innerHTML = `<div class="st-box"><label>切り出す長さ (mm)</label><input type="number" class="c_len" placeholder="例:2100" value="${len}" oninput="calcCut(); autoSave();"></div><div class="st-box"><label>本数</label><input type="number" class="c_qty" value="${qty}" min="1" oninput="calcCut(); autoSave();"></div><button onclick="if(document.querySelectorAll('.cut-row').length>1){this.parentElement.remove(); calcCut(); autoSave();}" style="background:#ef4444; color:white; border:none; border-radius:4px; height:32px; margin-top:14px; font-weight:bold;">✕</button>`; list.appendChild(row); calcCut(); }
    function calcCut() { let cuts = []; document.querySelectorAll('.cut-row').forEach(r => { let len = Number(r.querySelector('.c_len').value); let qty = Number(r.querySelector('.c_qty').value); if(len > 0 && qty > 0) { for(let i=0; i<qty; i++) cuts.push(len); } }); let stocks = []; document.querySelectorAll('.stock-row').forEach(r => { let len = Number(r.querySelector('.s_len').value); let qty = Number(r.querySelector('.s_qty').value); if(len > 0 && qty > 0) { for(let i=0; i<qty; i++) stocks.push(len); } }); const resEl = document.getElementById('res_cut_text'); if(cuts.length === 0) { resEl.innerHTML = '<span style="color:#94a3b8; font-size:12px;">切り出したい寸法を入力してください</span>'; return; } if(stocks.length === 0) { resEl.innerHTML = '<span style="color:#ef4444; font-size:12px;">手持ちの材料を入力してください</span>'; return; } let maxStock = Math.max(...stocks); for(let c of cuts) { if(c > maxStock) { resEl.innerHTML = `<span style="color:#ef4444;">エラー: 手持ちの最大材料(${maxStock}mm)を超える寸法(${c}mm)が含まれています。切れません！</span>`; return; } } cuts.sort((a,b) => b - a); stocks.sort((a,b) => a - b); let usedStocks = []; for(let sLen of stocks) { if (cuts.length === 0) break; let bestCombo = []; let bestSum = -1; function findBest(cIdx, combo, sum) { if(sum > bestSum) { bestSum = sum; bestCombo = [...combo]; } if(sum === sLen) return; for(let i = cIdx; i < cuts.length; i++) { if(i > cIdx && cuts[i] === cuts[i-1]) continue; if(sum + cuts[i] <= sLen) { combo.push(i); findBest(i + 1, combo, sum + cuts[i]); combo.pop(); if(bestSum === sLen) return; } } } findBest(0, [], 0); if (bestSum > 0) { usedStocks.push({ original: sLen, cuts: bestCombo.map(i => cuts[i]), rem: sLen - bestSum }); bestCombo.sort((a,b) => b - a).forEach(idx => { cuts.splice(idx, 1); }); } } let html = ''; if (cuts.length > 0) { html += `<div style="color:#ef4444; font-weight:bold; margin-bottom:10px; background:#fef2f2; padding:8px; border-radius:6px; border:1px solid #fca5a5;"> ⚠️ 手持ちの材料では足りません！<br> <span style="font-size:12px; font-weight:normal;">追加で材料を手配してください。（以下の寸法が切れませんでした）</span><br> ${cuts.join('mm, ')}mm </div>`; } else { html += `<div style="color:#10b981; font-weight:bold; margin-bottom:10px;">✅ 手持ちの材料ですべて切り出せます！</div>`; } usedStocks.forEach((r, idx) => { html += `<div style="background:#1e293b; padding:8px; border-radius:6px; margin-bottom:5px; font-size:12px;"> <span style="color:#facc15; font-weight:bold;">[元材 ${r.original}mm]</span> から <br> <span style="color:#38bdf8; font-size:14px; margin-left:10px;">${r.cuts.join('mm ＋ ')}mm</span> <br> <span style="color:#94a3b8; margin-left:10px;">(余り ${r.rem}mm)</span> </div>`; }); resEl.innerHTML = html; }
    function changeShapeUI() { let type = document.getElementById('t_shape_type').value; let html = ""; if(type === 'lshape') { html = `<div class="st-box"><label>W1 (最大幅 mm)</label><input type="number" id="sh_w1" value="4000" oninput="calcShape(); autoSave();"></div><div class="st-box"><label>H1 (最大奥 mm)</label><input type="number" id="sh_h1" value="3000" oninput="calcShape(); autoSave();"></div><div class="st-box"><label>W2 (欠け幅 mm)</label><input type="number" id="sh_w2" value="1000" oninput="calcShape(); autoSave();"></div><div class="st-box"><label>H2 (欠け奥 mm)</label><input type="number" id="sh_h2" value="1000" oninput="calcShape(); autoSave();"></div>`; } else if(type === 'triangle') { html = `<div class="st-box"><label>底辺 (mm)</label><input type="number" id="sh_b" value="3000" oninput="calcShape(); autoSave();"></div><div class="st-box"><label>高さ (mm)</label><input type="number" id="sh_h" value="4000" oninput="calcShape(); autoSave();"></div>`; } else if(type === 'trapezoid') { html = `<div class="st-box"><label>上底 (mm)</label><input type="number" id="sh_top" value="2000" oninput="calcShape(); autoSave();"></div><div class="st-box"><label>下底 (mm)</label><input type="number" id="sh_btm" value="4000" oninput="calcShape(); autoSave();"></div><div class="st-box"><label>高さ (mm)</label><input type="number" id="sh_h" value="3000" oninput="calcShape(); autoSave();"></div>`; } document.getElementById('shape-inputs').innerHTML = html; calcShape(); }
    function calcShape() { let type = document.getElementById('t_shape_type').value; let area = 0; if(type === 'lshape') { let w1 = Number(document.getElementById('sh_w1')?.value)||0, h1 = Number(document.getElementById('sh_h1')?.value)||0, w2 = Number(document.getElementById('sh_w2')?.value)||0, h2 = Number(document.getElementById('sh_h2')?.value)||0; area = (w1*h1 - w2*h2)/1000000; } else if(type === 'triangle') { let b = Number(document.getElementById('sh_b')?.value)||0, h = Number(document.getElementById('sh_h')?.value)||0; area = (b*h/2)/1000000; } else if(type === 'trapezoid') { let t = Number(document.getElementById('sh_top')?.value)||0, b = Number(document.getElementById('sh_btm')?.value)||0, h = Number(document.getElementById('sh_h')?.value)||0; area = ((t+b)*h/2)/1000000; } document.getElementById('res_shape_area').innerText = area > 0 ? area.toFixed(2) : "0.00"; }
    function calcWinder() { let w = Number(document.getElementById('t_w_stair').value) || 900; let type = document.getElementById('t_w_type').value; let cutBox = ""; if(type === '2') { cutBox = `${w + 50} × ${w + 50}`; } else if(type === '3') { cutBox = `${w + 50} × ${w + 50}`; } else if(type === '4') { cutBox = `${w + 50} × ${Math.round(w/2) + 50}`; } document.getElementById('res_winder_box').innerText = cutBox; }
    function convArea(from) { let m2=0, t=0, j=0; if(from==='m2'){ let raw=document.getElementById('t_heibei').value; if(raw===''){document.getElementById('t_tsubo').value='';document.getElementById('t_jo').value='';return;} m2=Number(raw); t=m2/3.305785; j=m2/1.62; document.getElementById('t_tsubo').value=t.toFixed(2); document.getElementById('t_jo').value=j.toFixed(2); } else if(from==='tsubo'){ let raw=document.getElementById('t_tsubo').value; if(raw===''){document.getElementById('t_heibei').value='';document.getElementById('t_jo').value='';return;} t=Number(raw); m2=t*3.305785; j=m2/1.62; document.getElementById('t_heibei').value=m2.toFixed(2); document.getElementById('t_jo').value=j.toFixed(2); } else if(from==='jo'){ let raw=document.getElementById('t_jo').value; if(raw===''){document.getElementById('t_heibei').value='';document.getElementById('t_tsubo').value='';return;} j=Number(raw); m2=j*1.62; t=m2/3.305785; document.getElementById('t_heibei').value=m2.toFixed(2); document.getElementById('t_tsubo').value=t.toFixed(2); } }
    function calcTape() { let len = Number(document.getElementById('t_tape_len').value)||0; let roll = Number(document.getElementById('t_tape_roll').value)||1; document.getElementById('res_tape').innerText = Math.ceil(len/roll); }
    function calcBondNavi() { let area = Number(document.getElementById('t_bond_area').value)||0; let type = document.getElementById('t_bond_type').value; let temp = document.getElementById('t_bond_temp').value; let kg = area * 0.3; if(type==='urethane'||type==='epoxy') kg = area * 0.35; document.getElementById('res_bond_kg').innerText = kg.toFixed(1); let wait = "", pot = ""; if(type==='acrylic'){ if(temp==='summer'){ wait="5〜10分"; pot="20〜30分"; }else if(temp==='spring'){ wait="10〜15分"; pot="30〜40分"; }else{ wait="15〜20分"; pot="40〜60分"; } } else if(type==='urethane'){ if(temp==='summer'){ wait="10〜15分"; pot="30〜40分"; }else if(temp==='spring'){ wait="15〜20分"; pot="40〜50分"; }else{ wait="20〜30分"; pot="50〜60分"; } } else{ if(temp==='summer'){ wait="10分"; pot="30分"; }else if(temp==='spring'){ wait="15分"; pot="40分"; }else{ wait="20分"; pot="50分"; } } document.getElementById('res_bond_time').innerText = `待ち: ${wait} / 貼付可能: ${pot}`; }
    function calcEst() { let area = Number(document.getElementById('t_est_area').value)||0; let mat = Number(document.getElementById('t_est_mat').value)||0; let work = Number(document.getElementById('t_est_work').value)||0; let other = Number(document.getElementById('t_est_other').value)||0; document.getElementById('res_est_total').innerText = Math.round(area*mat + area*work + other).toLocaleString(); }

    // ==========================================
    // 複数部屋・図面モード ロジック
    // ==========================================
    const planWrap = document.getElementById('plan-canvas-wrap'); const planCvs = document.getElementById('plan-cvs'); const pCtx = planCvs.getContext('2d');
    document.getElementById('p-btn-add').onclick = () => { let w = prompt("追加する部屋の【横幅 (mm)】", "2000"); if(!w) return; let h = prompt("追加する部屋の【奥行 (mm)】", "3000"); if(!h) return; let startX = p_rooms.length > 0 ? p_rooms[p_rooms.length-1].x + 500 : 0; let startY = p_rooms.length > 0 ? p_rooms[p_rooms.length-1].y + 500 : 0; p_rooms.push({ id: p_id_cnt++, x: startX, y: startY, w: Number(w)||2000, h: Number(h)||3000 }); p_sel = p_id_cnt - 1; p_mode = 'room'; updatePlanBtns(); drawPlan(); autoSave(); };
    document.getElementById('p-btn-del').onclick = () => { if(p_sel) { p_rooms = p_rooms.filter(r => r.id !== p_sel); p_sel = p_rooms.length > 0 ? p_rooms[0].id : null; drawPlan(); autoSave(); } };
    document.getElementById('p-btn-mode-room').onclick = () => { p_mode = 'room'; updatePlanBtns(); }; document.getElementById('p-btn-mode-grid').onclick = () => { p_mode = 'grid'; updatePlanBtns(); };
    const setPlanGridAlign = (axis, type) => { if (!p_sel) return; const r = p_rooms.find(rm => rm.id === p_sel); if (!r) return; let tw = Number(document.getElementById('p_tw').value) || 600; let th = Number(document.getElementById('p_th').value) || 150; let mj = Number(document.getElementById('p_mj').value) || 0; tw += mj; th += mj; const cx = r.x + r.w / 2; const cy = r.y + r.h / 2; if (axis === 'x') { if (type === 'wari') p_ox = cx - tw / 2; if (type === 'matagi') p_ox = cx; } else if (axis === 'y') { if (type === 'wari') p_oy = cy - th / 2; if (type === 'matagi') p_oy = cy; } drawPlan(); autoSave(); };
    document.getElementById('p-btn-x-wari').onclick = () => setPlanGridAlign('x', 'wari'); document.getElementById('p-btn-x-matagi').onclick = () => setPlanGridAlign('x', 'matagi'); document.getElementById('p-btn-y-wari').onclick = () => setPlanGridAlign('y', 'wari'); document.getElementById('p-btn-y-matagi').onclick = () => setPlanGridAlign('y', 'matagi');
    function updatePlanBtns() { document.getElementById('p-btn-mode-room').classList.toggle('btn-active', p_mode === 'room'); document.getElementById('p-btn-mode-grid').classList.toggle('btn-active', p_mode === 'grid'); document.getElementById('p-btn-mode-room').style.background = p_mode === 'room' ? '#007aff' : '#475569'; document.getElementById('p-btn-mode-grid').style.background = p_mode === 'grid' ? '#007aff' : '#475569'; }
    function snapRoom(room) { const snapDist = 300; const wall = Number(document.getElementById('p_wall').value) || 0; let snapX = room.x, snapY = room.y; let snappedX = false, snappedY = false; p_rooms.forEach(other => { if(other.id === room.id) return; if(!snappedX) { if(Math.abs(room.x - other.x) < snapDist) { snapX = other.x; snappedX = true; } else if(Math.abs((room.x + room.w) - (other.x + other.w)) < snapDist) { snapX = other.x + other.w - room.w; snappedX = true; } else if(Math.abs(room.x - (other.x + other.w + wall)) < snapDist) { snapX = other.x + other.w + wall; snappedX = true; } else if(Math.abs((room.x + room.w) - (other.x - wall)) < snapDist) { snapX = other.x - room.w - wall; snappedX = true; } } if(!snappedY) { if(Math.abs(room.y - other.y) < snapDist) { snapY = other.y; snappedY = true; } else if(Math.abs((room.y + room.h) - (other.y + other.h)) < snapDist) { snapY = other.y + other.h - room.h; snappedY = true; } else if(Math.abs(room.y - (other.y + other.h + wall)) < snapDist) { snapY = other.y + other.h + wall; snappedY = true; } else if(Math.abs((room.y + room.h) - (other.y - wall)) < snapDist) { snapY = other.y - room.h - wall; snappedY = true; } } }); room.x = snapX; room.y = snapY; }
    function drawPlan() {
        planCvs.width = planWrap.clientWidth; planCvs.height = planWrap.clientHeight; const gw = planCvs.width, gh = planCvs.height;
        if(p_rooms.length === 0) { pCtx.clearRect(0, 0, gw, gh); pCtx.fillStyle = "rgba(0,0,0,0.3)"; pCtx.font = "bold 16px sans-serif"; pCtx.textAlign = "center"; pCtx.textBaseline = "middle"; pCtx.fillText("「➕ 部屋を追加」ボタンから始めてください", gw/2, gh/2); return; }
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity; p_rooms.forEach(r => { if(r.x < minX) minX = r.x; if(r.y < minY) minY = r.y; if(r.x+r.w > maxX) maxX = r.x+r.w; if(r.y+r.h > maxY) maxY = r.y+r.h; });
        const pad = 1500; const scale = Math.min(gw / (maxX - minX + pad*2), gh / (maxY - minY + pad*2)); const cx = (minX + maxX)/2, cy = (minY + maxY)/2;
        pCtx.clearRect(0, 0, gw, gh); pCtx.save(); pCtx.translate(gw/2, gh/2); pCtx.scale(scale, scale); pCtx.translate(-cx, -cy);
        let tw = Number(document.getElementById('p_tw').value) || 600; let th = Number(document.getElementById('p_th').value) || 150; let mj = Number(document.getElementById('p_mj').value) || 0; tw += mj; th += mj;
        const region = new Path2D(); p_rooms.forEach(r => region.rect(r.x, r.y, r.w, r.h)); pCtx.fillStyle = "#ffffff"; pCtx.fill(region); pCtx.save(); pCtx.clip(region);
        if(tw > 50 && th > 20) { pCtx.strokeStyle = "rgba(0,0,0,0.15)"; pCtx.lineWidth = 1.5 / scale; pCtx.beginPath(); const startX = Math.floor(minX / tw) * tw + (p_ox % tw) - tw; const startY = Math.floor(minY / th) * th + (p_oy % th) - th; for(let x = startX; x <= maxX + tw; x += tw) { pCtx.moveTo(x, minY-pad); pCtx.lineTo(x, maxY+pad); } for(let y = startY; y <= maxY + th; y += th) { pCtx.moveTo(minX-pad, y); pCtx.lineTo(maxX+pad, y); } pCtx.stroke(); } pCtx.restore();
        const drawCutText = (txt, x, y) => { const fontSize = Math.max(16/scale, 100); pCtx.font = `bold ${fontSize}px sans-serif`; pCtx.textAlign = "center"; pCtx.textBaseline = "middle"; const tw = pCtx.measureText(txt).width; pCtx.fillStyle = "rgba(255, 255, 255, 0.85)"; pCtx.beginPath(); pCtx.roundRect(x - tw/2 - 10/scale, y - fontSize/2 - 5/scale, tw + 20/scale, fontSize + 10/scale, 8/scale); pCtx.fill(); pCtx.fillStyle = "#ef4444"; pCtx.fillText(txt, x, y); };
        p_rooms.forEach(r => { if(r.id === p_sel && p_mode === 'room') { pCtx.strokeStyle = "#38bdf8"; pCtx.lineWidth = 8 / scale; } else { pCtx.strokeStyle = "#64748b"; pCtx.lineWidth = 3 / scale; } pCtx.strokeRect(r.x, r.y, r.w, r.h); pCtx.fillStyle = "rgba(0,0,0,0.1)"; pCtx.font = `bold ${Math.min(r.w, r.h)*0.15}px sans-serif`; pCtx.textAlign = "center"; pCtx.textBaseline = "middle"; pCtx.fillText(`${r.w}×${r.h}`, r.x + r.w/2, r.y + r.h/2); let leftCut = (r.x - p_ox) % tw; if(leftCut <= 0) leftCut += tw; if(leftCut > tw) leftCut -= tw; let rightCut = tw - ((r.x + r.w - p_ox) % tw); if(rightCut === tw) rightCut = tw; else if(rightCut <= 0) rightCut += tw; let topCut = (r.y - p_oy) % th; if(topCut <= 0) topCut += th; if(topCut > th) topCut -= th; let botCut = th - ((r.y + r.h - p_oy) % th); if(botCut === th) botCut = th; else if(botCut <= 0) botCut += th; const tPadX = Math.min(r.w * 0.15, 250); const tPadY = Math.min(r.h * 0.15, 250); drawCutText(leftCut.toFixed(1), r.x + tPadX, r.y + r.h/2); drawCutText(rightCut.toFixed(1), r.x + r.w - tPadX, r.y + r.h/2); drawCutText(topCut.toFixed(1), r.x + r.w/2, r.y + tPadY); drawCutText(botCut.toFixed(1), r.x + r.w/2, r.y + r.h - tPadY); }); pCtx.restore();
    }
    planWrap.onpointerdown = (e) => { if(p_rooms.length === 0) return; p_dragging = true; planWrap._lastX = e.clientX; planWrap._lastY = e.clientY; let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity; p_rooms.forEach(r => { if(r.x<minX)minX=r.x; if(r.y<minY)minY=r.y; if(r.x+r.w>maxX)maxX=r.x+r.w; if(r.y+r.h>maxY)maxY=r.y+r.h; }); const scale = Math.min(planCvs.width / (maxX - minX + 3000), planCvs.height / (maxY - minY + 3000)); const cx = (minX + maxX)/2, cy = (minY + maxY)/2; const rect = planCvs.getBoundingClientRect(); const wx = (e.clientX - rect.left - planCvs.width/2) / scale + cx; const wy = (e.clientY - rect.top - planCvs.height/2) / scale + cy; if (p_mode === 'room') { p_sel = null; for(let i = p_rooms.length - 1; i >= 0; i--) { const r = p_rooms[i]; if(wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h) { p_sel = r.id; break; } } drawPlan(); } };
    planWrap.onpointermove = (e) => { if(!p_dragging || p_rooms.length === 0) return; e.preventDefault(); let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity; p_rooms.forEach(r => { if(r.x<minX)minX=r.x; if(r.y<minY)minY=r.y; if(r.x+r.w>maxX)maxX=r.x+r.w; if(r.y+r.h>maxY)maxY=r.y+r.h; }); const scale = Math.min(planCvs.width / (maxX - minX + 3000), planCvs.height / (maxY - minY + 3000)); const dx = (e.clientX - planWrap._lastX) / scale; const dy = (e.clientY - planWrap._lastY) / scale; planWrap._lastX = e.clientX; planWrap._lastY = e.clientY; if(p_mode === 'room' && p_sel) { const r = p_rooms.find(r => r.id === p_sel); if(r) { r.x += dx; r.y += dy; } } else if (p_mode === 'grid') { p_ox += dx; p_oy += dy; } drawPlan(); };
    planWrap.onpointerup = () => { p_dragging = false; if(p_mode === 'room' && p_sel) { const r = p_rooms.find(r => r.id === p_sel); if(r) snapRoom(r); drawPlan(); autoSave(); } };

    // ==========================================
    // タイル割り付けロジック
    // ==========================================
    const elCvs = document.getElementById('cvs'), ctx = elCvs.getContext('2d'), wrap = document.getElementById('canvas-wrap'); let dragging = false, lx, ly;
    function draw() { if(document.getElementById('app-tile').style.display === 'none') return; if (st.tw < 50 || st.th < 20) return; const safe_cw = Math.min(st.cw, st.rw - 100), safe_ch = Math.min(st.ch, st.rh - 100); const h = wrap.clientHeight, w = wrap.clientWidth, padW = 140, padH = 140; st.sc = Math.min((w - padW)/st.rw, (h - padH)/st.rh); elCvs.width = st.rw * st.sc + padW; elCvs.height = st.rh * st.sc + padH; ctx.save(); ctx.clearRect(0, 0, elCvs.width, elCvs.height); ctx.translate(elCvs.width/2, elCvs.height/2); const rw_h = st.rw / 2, rh_h = st.rh / 2, S2 = Math.SQRT2, W = st.tw + st.mj, H = st.th + st.mj; const labels = { l: new Set(), r: new Set(), t: new Set(), b: new Set() }; ctx.save(); ctx.beginPath(); if (safe_cw > 0 && safe_ch > 0) { ctx.moveTo(-rw_h*st.sc, -rh_h*st.sc); ctx.lineTo(rw_h*st.sc, -rh_h*st.sc); ctx.lineTo(rw_h*st.sc, (rh_h - safe_ch)*st.sc); ctx.lineTo((rw_h - safe_cw)*st.sc, (rh_h - safe_ch)*st.sc); ctx.lineTo((rw_h - safe_cw)*st.sc, rh_h*st.sc); ctx.lineTo(-rw_h*st.sc, rh_h*st.sc); } else { ctx.rect(-rw_h*st.sc, -rh_h*st.sc, st.rw*st.sc, st.rh*st.sc); } ctx.closePath(); ctx.clip(); if (st.pattern === 'herringbone' || st.pattern === 'chevron') { const CW = st.pattern === 'herringbone' ? (2*W - H)/S2 : W*S2, RH = H*S2; const rX = Math.ceil(st.rw / CW) + 2, rY = Math.ceil((st.rh + st.rw) / RH) + 2; for(let ix = -rX; ix <= rX; ix++) { for(let iy = -rY; iy <= rY; iy++) { const aX = ix * CW + st.ox, aY = st.pattern==='herringbone' ? ix * (-H / S2) + iy * RH + st.oy : iy * RH + st.oy; drawPoly(st.pattern==='herringbone' ? [{x: aX, y: aY}, {x: aX + W/S2, y: aY + W/S2}, {x: aX + (W-H)/S2, y: aY + (W+H)/S2}, {x: aX - H/S2, y: aY + H/S2}] : [{x: aX, y: aY}, {x: aX + W/S2, y: aY + W/S2}, {x: aX + W/S2, y: aY + W/S2 + RH}, {x: aX, y: aY + RH}], labels, rw_h, rh_h, safe_cw, safe_ch, ix, iy); drawPoly(st.pattern==='herringbone' ? [{x: aX, y: aY}, {x: aX - W/S2, y: aY + W/S2}, {x: aX - (W-H)/S2, y: aY + (W+H)/S2}, {x: aX + H/S2, y: aY + H/S2}] : [{x: aX, y: aY}, {x: aX - W/S2, y: aY + W/S2}, {x: aX - W/S2, y: aY + W/S2 + RH}, {x: aX, y: aY + RH}], labels, rw_h, rh_h, safe_cw, safe_ch, ix, iy); } } } else { const rX = Math.ceil(st.rw / W) + 2, rY = Math.ceil(st.rh / H) + 2, sm = shiftModes[st.shiftIdx].id; for(let iy = -rY; iy <= rY; iy++) { let shift = 0; if (sm === '1/2') shift = (((iy % 2) + 2) % 2) * (W / 2); else if (sm === '1/3') shift = (((iy % 3) + 3) % 3) * (W / 3); else if (sm === '1/4') shift = (((iy % 4) + 4) % 4) * (W / 4); else if (sm === 'random') shift = (Math.abs(Math.sin(iy * 12.9898) * 43758.5453) % 1) * W; else if (sm === 'custom') shift = ((iy * (Number(document.getElementById('customShift').value)||0)) % W + W) % W; for(let ix = -rX; ix <= rX; ix++) { const cX = ix * W + st.ox + shift, cY = iy * H + st.oy; drawPoly([{x: cX - W/2, y: cY - H/2}, {x: cX + W/2, y: cY - H/2}, {x: cX + W/2, y: cY + H/2}, {x: cX - W/2, y: cY + H/2}], labels, rw_h, rh_h, safe_cw, safe_ch, ix, iy); } } } ctx.restore(); ctx.setLineDash([5, 5]); ctx.strokeStyle = "rgba(0,122,255,0.4)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -rh_h*st.sc); ctx.lineTo(0, rh_h*st.sc); ctx.moveTo(-rw_h*st.sc, 0); ctx.lineTo(rw_h*st.sc, 0); ctx.stroke(); let sumi_ox = st.ox, sumi_oy = st.oy; if (st.pattern === 'normal') { sumi_ox = st.ox + W / 2; sumi_oy = st.oy + H / 2; } ctx.setLineDash([4, 4]); ctx.strokeStyle = "rgba(239, 68, 68, 0.85)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sumi_ox * st.sc, -rh_h*st.sc); ctx.lineTo(sumi_ox * st.sc, rh_h*st.sc); ctx.moveTo(-rw_h*st.sc, sumi_oy * st.sc); ctx.lineTo(rw_h*st.sc, sumi_oy * st.sc); ctx.stroke(); ctx.fillStyle = "rgba(239, 68, 68, 1)"; ctx.beginPath(); ctx.arc(sumi_ox * st.sc, sumi_oy * st.sc, 4, 0, Math.PI*2); ctx.fill(); const sumiX = Math.round(st.rw / 2 + sumi_ox); const sumiY = Math.round(st.rh / 2 + sumi_oy); const sumiX_r = st.rw - sumiX; const sumiY_b = st.rh - sumiY; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const midX = (-rw_h * st.sc + sumi_ox * st.sc) / 2; const sumiLineY = sumi_oy * st.sc; const txtX = `${sumiX} mm`; let tW = ctx.measureText(txtX).width; ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(midX - tW/2 - 4, sumiLineY - 18, tW + 8, 16); ctx.fillStyle = "#ef4444"; ctx.fillText(txtX, midX, sumiLineY - 10); const midY = (-rh_h * st.sc + sumi_oy * st.sc) / 2; const sumiLineX = sumi_ox * st.sc; const txtY = `${sumiY} mm`; tW = ctx.measureText(txtY).width; ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(sumiLineX + 8, midY - 8, tW + 8, 16); ctx.fillStyle = "#ef4444"; ctx.fillText(txtY, sumiLineX + 12 + tW/2, midY); const renderLabels = (vals, side) => { Array.from(vals).map(Number).filter(v => v > 1 && v < Math.max(st.tw, st.th) * 2).sort((a,b)=>b-a).slice(0,2).forEach((v, i, arr) => { const pad = 45, txt = v.toFixed(1); let fx = 0, fy = 0; if (side === 't' || side === 'b') { fx = (i * 60) - ((arr.length - 1) * 30); fy = (side === 't') ? -rh_h*st.sc - pad : rh_h*st.sc + pad; } else { fx = (side === 'l') ? -rw_h*st.sc - pad : rw_h*st.sc + pad; fy = (i * 24) - ((arr.length - 1) * 12); } const tw = ctx.measureText(txt).width; ctx.fillStyle = "white"; ctx.fillRect(fx-(tw/2+4), fy-10, tw+8, 20); ctx.fillStyle = "#b91c1c"; ctx.fillText(txt, fx, fy); }); }; renderLabels(labels.l, 'l'); renderLabels(labels.r, 'r'); renderLabels(labels.t, 't'); renderLabels(labels.b, 'b'); const areaSq = (st.rw * st.rh - safe_cw * safe_ch) / 1000000; document.getElementById('area').innerText = areaSq.toFixed(2); const needTiles = Math.ceil((areaSq * 1000000) / (st.tw * st.th) * (1 + st.loss / 100)); document.getElementById('total').innerText = needTiles; document.getElementById('boxCount').innerText = Math.ceil(needTiles / (st.box || 1)); const perimeterM = ((st.rw + st.rh) * 2 - st.door) / 1000; document.getElementById('hh_label').innerText = st.h_h; document.getElementById('perimeter').innerText = perimeterM > 0 ? perimeterM.toFixed(1) : 0; const hb_count = Math.ceil(perimeterM / (st.h_box || 1)); document.getElementById('hb_count').innerText = perimeterM > 0 ? hb_count : 0; const bondPerMeter = 0.03 * (st.h_h / 60); document.getElementById('bond_h').innerText = perimeterM > 0 ? (perimeterM * bondPerMeter).toFixed(1) : 0; document.getElementById('bond').innerText = (areaSq * 0.3).toFixed(1); document.getElementById('sumiX').innerText = sumiX; document.getElementById('sumiY').innerText = sumiY; document.getElementById('sumiX_r').innerText = sumiX_r; document.getElementById('sumiY_b').innerText = sumiY_b; ctx.restore(); }
    function drawPoly(pts, labels, rw_h, rh_h, cw, ch, ix, iy) { const b = { minX: Math.min(...pts.map(p=>p.x)), maxX: Math.max(...pts.map(p=>p.x)), minY: Math.min(...pts.map(p=>p.y)), maxY: Math.max(...pts.map(p=>p.y)) }; if(b.maxX < -rw_h || b.minX > rw_h || b.maxY < -rh_h || b.minY > rh_h) return; if(cw > 0 && ch > 0 && b.minX > rw_h - cw && b.minY > rh_h - ch) return; const isCut = pts.some(p => Math.abs(p.x) > rw_h + 0.5 || Math.abs(p.y) > rh_h + 0.5) || (cw > 0 && ch > 0 && pts.some(p => p.x > rw_h - cw && p.y > rh_h - ch)); ctx.fillStyle = isCut ? "#ffdfb4" : ((st.mode === 'ichimatsu' && (Math.abs(ix+iy)%2===0)) ? "#eee" : "#fff"); ctx.strokeStyle = "#ccc"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pts[0].x * st.sc, pts[0].y * st.sc); for(let i=1; i<pts.length; i++) ctx.lineTo(pts[i].x * st.sc, pts[i].y * st.sc); ctx.closePath(); ctx.fill(); ctx.stroke(); if(isCut) { if(b.minX < -rw_h + 0.1) labels.l.add((b.maxX - (-rw_h)).toFixed(1)); if(b.maxX > rw_h - 0.1 && (cw === 0 || b.minY < rh_h - ch)) labels.r.add((rw_h - b.minX).toFixed(1)); if(b.minY < -rh_h + 0.1) labels.t.add((b.maxY - (-rh_h)).toFixed(1)); if(b.maxY > rh_h - 0.1 && (cw === 0 || b.minX < rw_h - cw)) labels.b.add((rh_h - b.minY).toFixed(1)); if(cw > 0 && ch > 0 && pts.some(p => p.x > rw_h - cw && p.y > rh_h - ch)) { if(b.maxX > rw_h - cw && b.minY < rh_h - ch) labels.r.add((rw_h - cw - b.minX).toFixed(1)); if(b.maxY > rh_h - ch && b.minX < rw_h - cw) labels.b.add((rh_h - ch - b.minY).toFixed(1)); } } }
    const apply = () => { const S2 = Math.SQRT2, W = st.tw + st.mj, H = st.th + st.mj; if(st.pattern === 'herringbone') { st.ox = (st.x_m === 'wari') ? 0 : -(W - H) / (2 * S2); st.oy = (st.y_m === 'wari') ? 0 : -(W + H) / (2 * S2); } else if(st.pattern === 'chevron') { st.ox = (st.x_m === 'wari') ? 0 : -W / (2 * S2); st.oy = (st.y_m === 'wari') ? 0 : -(H * S2) / 2; } else { st.ox = (st.x_m === 'wari') ? 0 : -W/2; st.oy = (st.y_m === 'wari') ? 0 : -H/2; } document.getElementById('x-wari').classList.toggle('btn-active', st.x_m === 'wari'); document.getElementById('x-matagi').classList.toggle('btn-active', st.x_m === 'matagi'); document.getElementById('y-wari').classList.toggle('btn-active', st.y_m === 'wari'); document.getElementById('y-matagi').classList.toggle('btn-active', st.y_m === 'matagi'); draw(); autoSave(); };
    document.getElementById('toggleDetailBtn').onclick = () => { st.detail = !st.detail; document.getElementById('detail-panel').style.display = st.detail ? 'grid' : 'none'; document.getElementById('toggleDetailBtn').innerText = st.detail ? '🛠 現場設定 閉じる' : '🛠 現場設定 (ロス率・巾木・L字柱) 開く'; draw(); };
    document.getElementById('shiftBtn').onclick = () => { st.shiftIdx = (st.shiftIdx + 1) % shiftModes.length; updateBtns(); apply(); }; document.getElementById('herringBtn').onclick = () => { st.pattern = 'herringbone'; updateBtns(); apply(); }; document.getElementById('chevronBtn').onclick = () => { st.pattern = 'chevron'; updateBtns(); apply(); }; document.getElementById('modeBtn').onclick = () => { st.pattern = 'normal'; st.mode = (st.mode==='nagashi'?'ichimatsu':'nagashi'); updateBtns(); apply(); };
    function updateBtns() { const sm = shiftModes[st.shiftIdx]; document.getElementById('shiftBtn').innerText = sm.label; document.getElementById('shiftBtn').classList.toggle('btn-active', sm.id !== 'none' && st.pattern === 'normal'); document.getElementById('custom-row').style.display = (sm.id === 'custom' && st.pattern === 'normal') ? 'flex' : 'none'; const isDesign = st.pattern !== 'normal'; document.getElementById('shiftBtn').style.opacity = isDesign ? '0.5' : '1'; document.getElementById('shiftBtn').style.pointerEvents = isDesign ? 'none' : 'auto'; document.getElementById('herringBtn').classList.toggle('btn-active', st.pattern === 'herringbone'); document.getElementById('chevronBtn').classList.toggle('btn-active', st.pattern === 'chevron'); }
    document.getElementById('copyBtn').onclick = () => { const safe_cw = Math.min(st.cw, st.rw - 100), safe_ch = Math.min(st.ch, st.rh - 100); const areaSq = (st.rw * st.rh - safe_cw * safe_ch) / 1000000; const needTiles = Math.ceil((areaSq * 1000000) / (st.tw * st.th) * (1 + st.loss / 100)); const boxes = Math.ceil(needTiles / (st.box || 1)); const perimeterM = ((st.rw + st.rh) * 2 - st.door) / 1000; const hb_count = Math.ceil(perimeterM / (st.h_box || 1)); const bondPerMeter = 0.03 * (st.h_h / 60); const bond_h = perimeterM > 0 ? (perimeterM * bondPerMeter).toFixed(1) : 0; const bond = (areaSq * 0.3).toFixed(1); const W = st.tw + st.mj, H = st.th + st.mj; let sumi_ox = st.ox, sumi_oy = st.oy; if (st.pattern === 'normal') { sumi_ox = st.ox + W / 2; sumi_oy = st.oy + H / 2; } const sumiX = Math.round(st.rw / 2 + sumi_ox); const sumiY = Math.round(st.rh / 2 + sumi_oy); const sumiX_r = st.rw - sumiX; const sumiY_b = st.rh - sumiY; const txt = `【FloorPro 拾い出し＆墨出し】\n■部屋: ${st.rw}×${st.rh} mm\n■材料: ${st.tw}×${st.th} mm (目地${st.mj}mm)\n\n📍基準墨(十字) を打つ寸法:\n・縦墨: 左壁から ${sumiX} mm (右壁から ${sumiX_r} mm)\n・横墨: 奥壁から ${sumiY} mm (手前壁から ${sumiY_b} mm)\n\n■面積: ${areaSq.toFixed(2)} ㎡\n■必要数: ${needTiles}枚 (${boxes}箱) ※ロス${st.loss}%\n■巾木(H${st.h_h}): ${perimeterM > 0 ? perimeterM.toFixed(1) : 0}m (${hb_count}箱 / 糊: ${bond_h}kg)\n■床糊: 約 ${bond}kg`; const btn = document.getElementById('copyBtn'); btn.innerText = "コピー済！"; btn.style.background = "#10b981"; setTimeout(() => { btn.innerText = "結果コピー"; btn.style.background = ""; }, 2000); navigator.clipboard.writeText(txt).catch(()=>{}); };
    document.getElementById('x-wari').onclick = () => { st.x_m = 'wari'; apply(); }; document.getElementById('x-matagi').onclick = () => { st.x_m = 'matagi'; apply(); }; document.getElementById('y-wari').onclick = () => { st.y_m = 'wari'; apply(); }; document.getElementById('y-matagi').onclick = () => { st.y_m = 'matagi'; apply(); }; document.getElementById('resetBtn').onclick = () => { st.ox=0; st.oy=0; st.pattern='normal'; st.shiftIdx=0; st.cw=0; st.ch=0; document.getElementById('cw').value=0; document.getElementById('ch').value=0; updateBtns(); apply(); };
    document.getElementById('saveBtn').onclick = () => { document.getElementById('save-img').src = elCvs.toDataURL("image/png"); document.getElementById('modal').style.display = 'flex'; }; document.getElementById('close-btn').onclick = () => { document.getElementById('modal').style.display = 'none'; };
    tileIds.forEach(id => document.getElementById(id).oninput = (e) => { st[id] = Number(e.target.value); apply(); });
    const getT = (e) => e.touches ? e.touches[0] : e; wrap.ontouchstart = (e) => { dragging = true; const t = getT(e); lx = t.clientX; ly = t.clientY; };
    window.ontouchmove = (e) => { if(!dragging || document.activeElement.tagName === 'INPUT') return; const t = getT(e); e.preventDefault(); st.ox += (t.clientX - lx) / st.sc; st.oy += (t.clientY - ly) / st.sc; lx = t.clientX; ly = t.clientY; st.x_m = st.y_m = 'free'; ['x-wari','x-matagi','y-wari','y-matagi'].forEach(id => document.getElementById(id).classList.remove('btn-active')); draw(); autoSave(); };
    window.ontouchend = () => { dragging = false; };
    window.onresize = () => { if(document.getElementById('app-tile').style.display === 'flex') draw(); if(document.getElementById('app-plan').style.display === 'flex') drawPlan(); if(document.getElementById('app-photo').style.display === 'flex') resizePhotoCvs(); };

    // ==========================================
    // ★NEW: データのエクスポート・インポート・全削除機能
    // ==========================================

    // 全データをJSONファイルとしてダウンロード
    function exportData() {
        try {
            const projects = localStorage.getItem('floorpro_projects') || '[]';
            const autosave = localStorage.getItem('floorpro_autosave') || '{}';
            const backupData = JSON.stringify({ projects: JSON.parse(projects), autosave: JSON.parse(autosave) });

            const blob = new Blob([backupData], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `FloorPro_Backup_${new Date().toISOString().slice(0,10)}.json`; // 今日の日付のファイル名
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch(e) {
            alert("バックアップの作成に失敗しました。");
        }
    }

    // JSONファイルを読み込んでデータを復元
    function importData(e) {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function(event) {
            try {
                const data = JSON.parse(event.target.result);
                if (data.projects) {
                    localStorage.setItem('floorpro_projects', JSON.stringify(data.projects));
                }
                if (data.autosave) {
                    localStorage.setItem('floorpro_autosave', JSON.stringify(data.autosave));
                }
                alert("バックアップデータを復元しました！");
                renderSaves();
                loadAutoSave(); // オートセーブの状態（人工のカスタムリストなど）も反映
            } catch(err) {
                alert("ファイルの読み込みに失敗しました。正しいバックアップファイルを選択してください。");
            }
        };
        reader.readAsText(file);
        e.target.value = ''; // 連続で同じファイルを読み込めるようにリセット
    }

    // ブラウザの容量を空ける（全リセット）
    function clearAllData() {
        if (confirm("⚠️警告⚠️\n保存した現場データや人工の専用リストがすべて消去されます。\n\n※先に「バックアップ」をしておくことをお勧めします。\n本当に容量を空けてよろしいですか？")) {
            localStorage.removeItem('floorpro_projects');
            localStorage.removeItem('floorpro_autosave');
            alert("すべてのデータを消去し、容量を空けました。アプリを初期状態に戻します。");
            location.reload(); // 画面をリロードしてスッキリさせる
        }
    }

    // 初期化ロード
    window.onload = () => {
        document.getElementById('stairsCopyBtn').onclick = stairsCopy;
        loadAutoSave(); updateBtns(); apply(); drawPlan(); calcStairs(); calcNinkuTotal();
    };
