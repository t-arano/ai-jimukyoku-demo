const orgs=['サンプル法人A','サンプル法人B','サンプル法人C'],roles=['管理者','経理担当','現場担当','請求担当','事務局'];
const pages=['ホーム','勤務シフト','介護報酬請求','予算管理','利用実績','請求前チェック','会議・議事録','共有資料','AIアシスタント'];
const app=document.querySelector('#app'), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const write=(key,v)=>localStorage.setItem(key,JSON.stringify(v));
let session=null,page='ホーム',month='2026-12',facility='すべて',account='すべて',draft=[],decisions=[],memo='',share='3法人合同会議の参加者';
const key=k=>'nanatsuboshi:'+session.org+':'+k;
const get=(k,d)=>read(key(k),d),set=(k,v)=>write(key(k),v);
const money=n=>Number(n).toLocaleString('ja-JP');
const options=(items,current)=>items.map(x=>'<option '+(x===current?'selected':'')+'>'+esc(x)+'</option>').join('');
const card=(label,value)=>'<div class="card"><span class="muted">'+label+'</span><strong>'+value+'</strong></div>';
const table=(heads,rows)=>'<table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
function allowed(){return pages.filter(p=>{if(p==='予算管理')return session.org===orgs[0]&&['管理者','経理担当','事務局'].includes(session.role);if(p==='利用実績'||p==='請求前チェック')return session.org!==orgs[0]&&(['管理者','請求担当','事務局'].includes(session.role)||(p==='利用実績'&&session.role==='現場担当'));return true})}
function login(){session=null;app.innerHTML='<section class="login"><span class="badge">サンプルデータ・デモ環境</span><h1>AI事務局</h1><p class="muted">法人と役割を選択して、業務を開始します。</p><form onsubmit="enter(event)"><label>法人<select id="org">'+options(orgs)+'</select></label><label>役割<select id="role">'+options(roles)+'</select></label><button class="primary">ログイン</button></form></section>'}
function enter(e){e.preventDefault();session={org:document.querySelector('#org').value,role:document.querySelector('#role').value};page='ホーム';draft=[];decisions=[];memo='';facility=account='すべて';render()}
function go(p){if(allowed().includes(p)){page=p;render()}}
function render(){app.innerHTML='<aside><h2>AI事務局</h2><nav>'+allowed().map(p=>'<button class="'+(p===page?'active':'')+'" onclick="go(\''+p+'\')">'+p+'</button>').join('')+'</nav><footer><small>サンプルデータ専用</small><br>'+esc(session.org)+'<br>'+esc(session.role)+'</footer></aside><main><header><div><span class="muted">'+esc(session.org)+' / '+esc(session.role)+'</span><h1>'+page+'</h1></div><div class="toolbar"><span class="badge">デモ環境</span><button onclick="login()">法人・役割切替</button></div></header><div id="content"></div></main>';document.querySelector('#content').innerHTML=({ 'ホーム':home,'勤務シフト':shiftPage,'介護報酬請求':billingPage,'予算管理':budget,'利用実績':attendance,'請求前チェック':checks,'会議・議事録':meeting,'AIアシスタント':meeting,'共有資料':documents})[page]()}
function tasks(){return get('tasks',[{title:'月次資料の確認',role:'事務局',due:'2026-12-21',status:'確認待ち'},{title:'業務実績の整理',role:session.org===orgs[0]?'経理担当':'請求担当',due:'2026-12-22',status:'進行中'}])}
function home(){let ts=tasks().filter(t=>session.role==='管理者'||session.role==='事務局'||t.role===session.role);return '<h2>本日の業務</h2><div class="cards">'+card('担当業務',ts.length+' 件')+card('期限間近',ts.filter(t=>t.due<='2026-12-22'&&t.status!=='完了').length+' 件')+card('確認待ち',ts.filter(t=>t.status==='確認待ち').length+' 件')+card('新着のお知らせ','2 件')+'</div><section><h2>担当業務一覧</h2>'+table(['業務','担当','期限','進捗','共有先'],ts.map(t=>[esc(t.title),esc(t.role),esc(t.due),esc(t.status),esc(t.share||'法人内')]))+'</section><section><h2>3法人共通のお知らせ</h2><div class="notice">12月21日　3法人合同会議を開催します。</div><div class="notice">12月25日　月次業務資料の確認期限です。</div></section>'}
function parseCSV(s){let rows=[],r=[],v='',q=false;for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(q&&s[i+1]==='"'){v+='"';i++}else q=!q}else if(c===','&&!q){r.push(v);v=''}else if(c==='\n'&&!q){r.push(v.replace(/\r$/,''));rows.push(r);r=[];v=''}else v+=c}if(v||r.length){r.push(v);rows.push(r)}if(q)throw Error('CSVの引用符を確認してください');return rows.filter(r=>r.some(Boolean))}
async function importCSV(type,file){try{let names={budget:'予算表',actual:'会計実績',records:'利用予定'},s=file?await file.text():await (await fetch('samples/'+names[type]+'.csv')).text(),rows=parseCSV(s.replace(/^\uFEFF/,'')),header=rows.shift(),expected=type==='records'?['管理番号','記号','日付','状態','必須項目']:['施設','勘定科目',type==='budget'?'予算':'実績'];if(header.join()!==expected.join()||!rows.length||rows.some(r=>r.length!==expected.length))throw Error('CSVの列を確認してください');if(type==='records'){if(rows.some(r=>!r[0]||!/^\d{4}-\d{2}-\d{2}$/.test(r[2])||!['出席','欠席','未入力'].includes(r[3])))throw Error('利用予定の値を確認してください');set(type,rows.map((r,i)=>({id:i+1,num:r[0],name:r[1],date:r[2],status:r[3],required:r[4],reviewed:false})));month=rows[0][2].slice(0,7)}else{if(rows.some(r=>!r[0]||!r[1]||r[2]===''||!Number.isFinite(Number(r[2]))||Number(r[2])<0))throw Error('CSVの値を確認してください');set(type,rows)}render();alert('取り込みが完了しました')}catch(e){alert(e.message)}}
function importer(type,label){return '<button onclick="importCSV(\''+type+'\')">'+label+' サンプル取込</button><label>'+label+' CSV <input type="file" accept=".csv" onchange="importCSV(\''+type+'\',this.files[0])"></label>'}
function budgetRows(){let map=new Map();for(let [type,idx] of [['budget',2],['actual',3]])for(let r of get(type,[])){let k=JSON.stringify(r.slice(0,2));if(!map.has(k))map.set(k,[...r.slice(0,2),0,0]);map.get(k)[idx]+=Number(r[2])}return [...map.values()]}
function totals(rows){return rows.reduce((a,r)=>[a[0]+r[2],a[1]+r[3],a[2]+Math.max(0,r[3]-r[2])],[0,0,0])}
function rate(b,a){return b?(a/b*100).toFixed(1)+'%':'—'}
function budget(){let all=budgetRows(),rows=all.filter(r=>(facility==='すべて'||r[0]===facility)&&(account==='すべて'||r[1]===account)),[b,a,o]=totals(rows);return '<section><h2>データ取込</h2><div class="toolbar">'+importer('budget','予算表')+importer('actual','会計実績')+'</div></section><div class="cards">'+card('累計予算',money(b)+'円')+card('累計実績',money(a)+'円')+card('予算超過額',money(o)+'円')+card('予算執行率',rate(b,a))+'</div><section><h2>施設別・勘定科目別予算実績</h2><div class="toolbar">施設 <select onchange="facility=this.value;render()">'+options(['すべて',...new Set(all.map(r=>r[0]))],facility)+'</select> 勘定科目 <select onchange="account=this.value;render()">'+options(['すべて',...new Set(all.map(r=>r[1]))],account)+'</select></div>'+table(['施設','勘定科目','予算','実績','差額（予算−実績）','執行率'],rows.map(r=>[esc(r[0]),esc(r[1]),money(r[2]),money(r[3]),'<span class="'+(r[2]<r[3]?'warn':'')+'">'+money(r[2]-r[3])+'</span>',rate(r[2],r[3])]))+'<div class="toolbar"><button class="primary" onclick="report()">報告文を作成</button></div></section><section><h2>会議用報告文の下書き</h2><textarea id="report">'+esc(get('report',''))+'</textarea><button class="primary" onclick="set(\'report\',document.querySelector(\'#report\').value);alert(\'保存しました\')">保存</button></section>'}
function report(){let rows=budgetRows().filter(r=>(facility==='すべて'||r[0]===facility)&&(account==='すべて'||r[1]===account)),[b,a,o]=totals(rows);document.querySelector('#report').value='予算実績報告（'+facility+'／'+account+'）\n累計予算は'+money(b)+'円、累計実績は'+money(a)+'円、執行率は'+rate(b,a)+'です。\n科目別の超過額合計は'+money(o)+'円です。\n'+rows.filter(r=>r[3]>r[2]).map(r=>r[0]+'・'+r[1]+'：'+money(r[3]-r[2])+'円超過').join('\n')+'\n超過項目の要因と今後の見通しを会議で確認します。'}
function records(){return get('records',[])}
function monthly(){return records().filter(r=>r.date.startsWith(month))}
function monthPicker(){return '<input type="month" value="'+month+'" onchange="month=this.value;render()">'}
function updateRecord(id,field,value){let rs=records();let r=rs.find(r=>r.id===id);r[field]=value;if(field==='status')r.reviewed=false;set('records',rs);render()}
function attendance(){let rs=monthly(),dates=[...new Set(rs.map(r=>r.date))].sort(),nums=[...new Set(rs.map(r=>r.num))];return '<section><h2>A事業所　利用実績</h2><div class="toolbar">'+monthPicker()+importer('records','利用予定')+'</div></section><div class="cards">'+card('利用予定',rs.length+' 件')+['出席','欠席','未入力'].map(s=>card(s,rs.filter(r=>r.status===s).length+' 件')).join('')+'</div><section>'+table(['管理番号','記号',...dates],nums.map(n=>[esc(n),esc(rs.find(r=>r.num===n).name),...dates.map(d=>rs.filter(r=>r.num===n&&r.date===d).map(r=>'<select onchange="updateRecord('+r.id+',\'status\',this.value)">'+options(['出席','欠席','未入力'],r.status)+'</select>').join(' ')||'—')]))+'</section>'}
function issues(){let rs=monthly();return [['未入力',rs.filter(r=>r.status==='未入力')],['重複',rs.filter(r=>rs.filter(x=>x.num===r.num&&x.date===r.date).length>1)],['必須項目の不足',rs.filter(r=>!r.required||!r.name)],['予定から欠席への変更',rs.filter(r=>r.status==='欠席'&&!r.reviewed)]]}
function checks(){return '<section><h2>A事業所　請求前チェック</h2><div class="toolbar">'+monthPicker()+'<button class="primary" onclick="render()">再チェック</button><button onclick="exportCSV()">CSV出力（チェック結果）</button><button onclick="exportCSV(true)">CSV出力（実績一覧）</button></div>'+table(['確認項目','検出数','担当者','進捗','操作'],issues().map(([name,rs],i)=>[name,rs.length,'請求担当',rs.length?'要確認':'確認済み','<button onclick="openIssue('+i+')" '+(!rs.length?'disabled':'')+'>記録を開く</button>']))+'</section><dialog id="issue"></dialog>'}
function openIssue(i){let [name,rs]=issues()[i],d=document.querySelector('#issue');d.innerHTML='<h2>'+name+'</h2>'+rs.map(r=>'<section><b>'+esc(r.num)+' / '+esc(r.date)+'</b><label>記号 <input id="name'+r.id+'" value="'+esc(r.name)+'"></label><label>状態 <select id="status'+r.id+'">'+options(['出席','欠席','未入力'],r.status)+'</select></label><label>必須項目 <input id="required'+r.id+'" value="'+esc(r.required)+'"></label><label><input type="checkbox" id="review'+r.id+'" '+(r.reviewed?'checked':'')+'>欠席変更を確認した</label><button class="primary" onclick="saveIssue('+r.id+')">修正を保存</button> '+(i===1?'<button onclick="removeRecord('+r.id+')">重複記録を削除</button>':'')+'</section>').join('')+'<button onclick="document.querySelector(\'#issue\').close()">閉じる</button>';d.showModal()}
function saveIssue(id){let rs=records(),r=rs.find(x=>x.id===id);for(let f of ['name','status','required'])r[f]=document.querySelector('#'+f+id).value;r.reviewed=document.querySelector('#review'+id).checked;set('records',rs);render()}
function removeRecord(id){if(confirm('この重複記録を削除しますか？')){set('records',records().filter(r=>r.id!==id));render()}}
function exportCSV(actual=false){let rows=actual?[['管理番号','記号','日付','状態','必須項目'],...monthly().map(r=>[r.num,r.name,r.date,r.status,r.required])]:[['確認項目','検出数','担当者','進捗'],...issues().map(([n,r])=>[n,r.length,'請求担当',r.length?'要確認':'確認済み'])];let blob=new Blob(['\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=actual?'利用実績.csv':'請求前チェック.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const sampleMemo='決定：12月の合同会議で月次資料を共有する。\nサンプル法人A：予算実績報告を準備する。期限 2026-12-21\nサンプル法人B：利用実績一覧を準備する。期限 2026-12-22\nサンプル法人C：請求前チェック結果を整理する。期限 2026-12-23';
function meeting(){return '<section><h2>会議メモの整理</h2><p class="muted">会議メモから決定事項と担当業務の候補を抽出します。</p><textarea id="memo" oninput="memo=this.value">'+esc(memo)+'</textarea><div class="toolbar"><button onclick="memo=sampleMemo;render()">サンプルメモを入力</button><button class="primary" onclick="generate()">下書きを作成</button></div></section><section><h2>決定事項の下書き</h2>'+table(['決定事項'],decisions.map((d,i)=>['<input style="width:100%;max-width:none" value="'+esc(d)+'" onchange="decisions['+i+']=this.value">']))+'</section><section><h2>担当業務の候補</h2>'+table(['担当法人','準備する資料・内容','担当','期限'],draft.map((d,i)=>['<select onchange="draft['+i+'].org=this.value">'+options(orgs,d.org)+'</select>','<input value="'+esc(d.title)+'" onchange="draft['+i+'].title=this.value">','<select onchange="draft['+i+'].role=this.value">'+options(roles,d.role)+'</select>','<input type="date" value="'+esc(d.due)+'" onchange="draft['+i+'].due=this.value">']))+'<div class="toolbar">共有先 <select onchange="share=this.value">'+options(['3法人合同会議の参加者','担当法人内'],share)+'</select><button class="primary" onclick="registerTasks()" '+(!draft.length?'disabled':'')+'>担当業務に登録</button></div></section>'}
function generate(){let lines=memo.split(/\n+/).map(s=>s.trim()).filter(Boolean);decisions=lines.filter(s=>/決定|合意|承認/.test(s));draft=lines.filter(s=>!decisions.includes(s)).map(s=>{let org=orgs.find(o=>s.includes(o))||session.org,date=s.match(/\d{4}-\d{2}-\d{2}/)?.[0]||'';return {org,title:s.replace(org,'').replace(/^[:：\s]+/,'').replace(/期限\s*\d{4}-\d{2}-\d{2}/,'').trim(),role:'事務局',due:date,status:'未着手'}});render()}
function registerTasks(){if(draft.some(d=>!d.title.trim()||!d.due)){alert('業務内容と期限を入力してください');return}for(let d of draft){let k='nanatsuboshi:'+d.org+':tasks',base=read(k,[{title:'月次資料の確認',role:'事務局',due:'2026-12-21',status:'確認待ち'},{title:'業務実績の整理',role:d.org===orgs[0]?'経理担当':'請求担当',due:'2026-12-22',status:'進行中'}]);write(k,[...base,{...d,share}])}draft=[];go('ホーム');alert('担当業務を登録しました')}
function documents(){return '<section><h2>共有資料・ひな型</h2>'+table(['資料名','説明'],[['月次予算実績報告書','施設・勘定科目ごとの予算と実績の報告'],['利用実績一覧','月別の利用予定・出欠管理'],['請求前確認表','未入力・重複・必須項目の確認'],['合同会議議事録','決定事項と担当業務の整理']])+'</section>'}
const shiftStaff = Array.from({ length: 10 }, (_, i) =>
  'サンプル職員' + String(i + 1).padStart(2, '0'));
const shiftTypes = ['未設定', '早番', '日勤', '遅番', '夜勤', '休み'];
const shiftLabels = ['—', '早', '日', '遅', '夜', '休'];
let shiftMonth = '2026-12';

function shiftDates() {
  const first = new Date(shiftMonth + '-01T00:00:00Z');
  const dates = [];
  for (const day = new Date(first); day.getUTCMonth() === first.getUTCMonth(); day.setUTCDate(day.getUTCDate() + 1)) {
    dates.push(new Date(day));
  }
  return dates;
}

function shiftKey() {
  return 'shifts:' + shiftMonth;
}

function shiftSchedule(dates) {
  return get(shiftKey(), shiftStaff.map(() => dates.map(() => '未設定')));
}

function autoCreateShifts() {
  const dates = shiftDates();
  if (shiftSchedule(dates).some(row => row.some(value => value !== '未設定')) &&
      !confirm('この月のシフトを自動作成した内容で置き換えますか？')) return;

  // Five pairs rotate continuously, including across month boundaries.
  const rotation = [
    ['夜勤', '夜勤'], ['休み', '休み'], ['早番', '遅番'],
    ['日勤', '日勤'], ['休み', '休み']
  ];
  const schedule = shiftStaff.map((_, worker) => dates.map(date => {
    const days = Math.floor(date.getTime() / 86400000);
    const slot = ((days + Math.floor(worker / 2)) % 5 + 5) % 5;
    return rotation[slot][worker % 2];
  }));
  set(shiftKey(), schedule);
  refreshShiftGrid();
}

function changeShiftMonth(value) {
  if (!/^\d{4}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value + '-01'))) return;
  shiftMonth = value;
  refreshShiftGrid();
}

function changeShiftCell(input) {
  const schedule = shiftSchedule(shiftDates());
  const { worker, day } = input.dataset;
  schedule[worker][day] = input.value;
  set(shiftKey(), schedule);
  const row = input.closest('tr');
  row.querySelector('[data-night]').textContent = schedule[worker].filter(value => value === '夜勤').length;
  row.querySelector('[data-work]').textContent = schedule[worker].filter(value => value !== '休み' && value !== '未設定').length;
  input.dataset.shift = input.value;
}

function refreshShiftGrid() {
  document.querySelector('#shift-grid').innerHTML = shiftGrid();
}

function shiftGrid() {
  const dates = shiftDates();
  const schedule = shiftSchedule(dates);
  const headers = dates.map(date => '<th scope="col">' + date.getUTCDate() +
    '<small>' + '日月火水木金土'[date.getUTCDay()] + '</small></th>').join('');
  const rows = schedule.map((shifts, worker) => {
    const cells = shifts.map((value, day) => {
      const choices = shiftTypes.map((type, i) => '<option value="' + type + '"' +
        (type === value ? ' selected' : '') + '>' + shiftLabels[i] + '</option>').join('');
      return '<td><select aria-label="' + shiftStaff[worker] + ' ' + (day + 1) +
        '日の勤務区分" data-worker="' + worker + '" data-day="' + day + '" data-shift="' +
        esc(value) + '" onchange="changeShiftCell(this)">' + choices + '</select></td>';
    }).join('');
    const nights = shifts.filter(value => value === '夜勤').length;
    const working = shifts.filter(value => value !== '休み' && value !== '未設定').length;
    return '<tr><th scope="row">' + shiftStaff[worker] + '</th>' + cells +
      '<td data-night>' + nights + '</td><td data-work>' + working + '</td></tr>';
  }).join('');
  return '<table class="shift-table"><thead><tr><th scope="col">介護職員</th>' + headers +
    '<th scope="col">夜勤回数</th><th scope="col">勤務日数</th></tr></thead><tbody>' + rows + '</tbody></table>';
}

function shiftPage() {
  return '<section class="shift-panel"><h2>月間勤務シフト表</h2><div class="toolbar">' +
    '<label>対象月 <input type="month" min="0001-01" max="9999-12" value="' + shiftMonth +
    '" onchange="changeShiftMonth(this.value)"></label>' +
    '<button class="primary" onclick="autoCreateShifts()">自動作成</button></div>' +
    '<p class="muted">早＝早番、日＝日勤、遅＝遅番、夜＝夜勤、休＝休み、—＝未設定</p>' +
    '<p class="muted">各セルで勤務区分を変更できます。入力内容はこのブラウザに保存されます。</p>' +
    '<div id="shift-grid" tabindex="0" role="region" aria-label="月間勤務シフト表">' +
    shiftGrid() + '</div></section>';
}

const billingTabs = ['ダッシュボード', '利用者別集計', '請求前チェック', '返戻・過誤台帳', '加算チェック'];
const billingStatuses = ['未対応', '修正中', '再請求済み'];
const billingServices = ['施設介護サービス', '短期入所生活介護'];
const billingActuals = [24120, 22800, 19600, 25640, 20400, 23780, 21200, 18400].map((units, i) => ({
  id: i + 1,
  name: 'サンプル利用者' + String(i + 1).padStart(2, '0'),
  service: billingServices[i < 6 ? 0 : 1],
  units,
  share: [1, 1, 2, 1, 3, 1, 2, 3][i]
}));
const billingDetails = billingActuals.filter(item => item.id !== 7).map(item => ({
  ...item,
  units: item.units + (item.id === 3 ? 240 : 0),
  service: item.id === 8 ? billingServices[0] : item.service
}));
const billingCases = [
  { id: 'returned-02', type: '返戻', user: 2, reason: '被保険者情報の記載に不一致', status: '未対応' },
  { id: 'returned-05', type: '返戻', user: 5, reason: '算定単位の確認が必要', status: '修正中' },
  { id: 'held-04', type: '保留', user: 4, reason: '給付管理票の提出状況を確認', status: '提出状況を確認中' },
  { id: 'adjusted-06', type: '過誤', user: 6, reason: '確定後にサービス日数の誤りが判明', status: '取下げ手続き中' }
];
let billingTab = 0;

function billingCalendar(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now);
  const { year, month, day } = Object.fromEntries(parts.map(part => [part.type, Number(part.value)]));
  const label = offset => {
    const date = new Date(Date.UTC(year, month - 1 + offset, 1));
    return date.getUTCFullYear() + '年' + (date.getUTCMonth() + 1) + '月';
  };
  return { day, service: label(-1), claim: label(0), next: label(1) };
}

function billingPage() {
  const screens = [billingDashboard, billingSummary, billingChecks, billingLedger, billingAdditions];
  return '<p class="muted">サンプルデータ・デモ環境。金額と要件は操作例です。</p>' +
    '<div class="toolbar billing-tabs" aria-label="介護報酬請求の画面">' +
    billingTabs.map((title, i) => '<button aria-pressed="' + (i === billingTab) +
      '" onclick="billingTab=' + i + ';render()">' + title + '</button>').join('') +
    '</div>' + screens[billingTab]();
}

function billingDashboard() {
  const calendar = billingCalendar();
  const deadline = calendar.day < 10 ? 'あと' + (10 - calendar.day) + '日' :
    calendar.day === 10 ? '本日締切' : '受付終了（次回 ' + calendar.next + '1〜10日）';
  const steps = [
    ['実績の確定', '完了', 'サービス提供実績を集計'],
    ['明細の作成', '完了', '実績をもとに明細を作成'],
    ['請求前チェック', '対応中', '請求漏れや単位の差を確認'],
    ['伝送（1〜10日）', '未着手', '国保連へ請求データを伝送'],
    ['審査結果の確認', '待ち', '形式・資格・給付上限などの審査結果を確認'],
    ['返戻対応', '該当時', '理由を確認し、修正後に次の受付期間で再請求'],
    ['入金確認', '待ち', '支払通知と入金額を突合']
  ];
  return '<section><h2>' + calendar.claim + 'の請求サイクル</h2><div class="cards">' +
    card('サービス提供月', calendar.service) + card('伝送締切（日本時間）', calendar.claim + '10日') +
    card('締切まで', deadline) + card('入金予定月の例', calendar.next) +
    '</div><h3>サンプル進捗</h3><ol class="billing-steps">' + steps.map(([title, status, note]) =>
      '<li><strong>' + title + '</strong> <span class="badge">' + status + '</span><div>' + note + '</div></li>'
    ).join('') + '</ol><p class="muted">利用者負担分は施設から利用者へ別途請求・徴収します。</p></section>';
}

function billingSummary() {
  const totals = [0, 0, 0];
  const yen = value => money(value) + '円';
  const rows = billingActuals.map(item => {
    const amount = item.units * 10;
    const copay = amount * item.share / 10;
    totals[0] += item.units;
    totals[1] += amount - copay;
    totals[2] += copay;
    return [item.name, item.service, money(item.units), yen(amount - copay), item.share + '割', yen(copay)];
  });
  rows.push(['<strong>合計</strong>', '—', money(totals[0]), yen(totals[1]), '—', yen(totals[2])]);
  return '<section><h2>利用者別集計</h2><p class="muted">サービス実績から試算。デモでは1単位10円。利用者負担は施設が別途請求します。</p>' +
    '<div class="billing-scroll">' + table(['利用者', 'サービス種類', '単位数', '給付費', '負担割合', '利用者負担'], rows) + '</div></section>';
}

function billingChecks() {
  const details = new Map(billingDetails.map(item => [item.id, item]));
  const missing = billingActuals.filter(item => !details.has(item.id));
  const warnings = billingActuals.flatMap(item => {
    const detail = details.get(item.id);
    if (!detail) return [];
    const differences = [];
    if (item.units !== detail.units) differences.push('単位数：実績 ' + money(item.units) + '／明細 ' + money(detail.units));
    if (item.service !== detail.service) differences.push('サービス種類：実績 ' + item.service + '／明細 ' + detail.service);
    return differences.length ? [[item.name, differences.join('、')]] : [];
  });
  return '<section><h2>実績と請求明細の突合</h2><div class="cards">' +
    card('突合一致', (billingActuals.length - missing.length - warnings.length) + '件') +
    card('請求漏れ', missing.length + '件') + card('明細の要確認', warnings.length + '件') +
    '</div><h3 class="warn">請求漏れ</h3><div class="billing-scroll">' +
    table(['利用者', '実績サービス', '実績単位数'], missing.map(item => [item.name, item.service, money(item.units)])) +
    '</div><h3 class="warn">内容の確認が要る明細</h3><div class="billing-scroll">' +
    table(['利用者', '確認内容'], warnings) + '</div></section>';
}

function changeBillingStatus(id, value) {
  if (billingStatuses.includes(value) && billingCases.some(item => item.id === id && item.type === '返戻')) {
    set('billingCaseStatuses', { ...get('billingCaseStatuses', {}), [id]: value });
  }
}

function billingLedger() {
  const statuses = get('billingCaseStatuses', {});
  const rows = billingCases.map(item => [
    item.type, billingActuals[item.user - 1].name, item.reason,
    item.type === '返戻' ? '<select aria-label="' + billingActuals[item.user - 1].name +
      'の対応状況" onchange="changeBillingStatus(\'' + item.id + '\',this.value)">' +
      options(billingStatuses, statuses[item.id] || item.status) + '</select>' : item.status,
    item.type === '返戻' ? billingCalendar().next + '10日（例）' : '—'
  ]);
  return '<section><h2>返戻・保留・過誤の管理台帳</h2><p class="muted">返戻の対応状況はこのブラウザに保存されます。</p>' +
    '<div class="billing-scroll">' + table(['区分', '利用者', '理由', '対応状況', '再請求期限'], rows) +
    '</div></section>';
}

function billingAdditions() {
  const rows = [
    ['介護職員等処遇改善加算', '対象サービス・申請区分を確認済み', '賃金改善計画と職員への周知を確認済み', '賃金台帳の確認待ち', '届出済み'],
    ['サービス提供体制強化加算', '対象サービスを確認済み', '資格保有者の割合を確認中', '資格証・職員名簿を確認済み', '準備中'],
    ['夜勤職員配置加算', '対象施設を確認済み', '夜勤配置の実績を確認中', '勤務実績表の確認待ち', '未届出']
  ];
  return '<section><h2>加算の算定要件・届出チェック</h2>' +
    '<p class="muted">確認項目の例です。対象サービスや加算区分によって実際の要件は異なります。</p>' +
    '<div class="billing-scroll">' + table(['加算名', '対象・区分の確認', '体制・実績の確認', '根拠資料の確認', '届出状況'], rows) +
    '</div></section>';
}

login();
