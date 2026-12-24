const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const source = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

function harness() {
  const elements = new Map();
  const storage = new Map();
  const element = () => {
    const classes = new Set();
    const attributes = new Map();
    return {
      style: {}, innerHTML: '', textContent: '', children: [], dataset: {},
      classList: { add(...v) { v.forEach(c => classes.add(c)); }, remove(...v) { v.forEach(c => classes.delete(c)); },
        toggle(c, state) { if (state ?? !classes.has(c)) { classes.add(c); return true; } classes.delete(c); return false; },
        contains(c) { return classes.has(c); } },
      setAttribute(k,v) { attributes.set(k,v); }, getAttribute(k) { return attributes.get(k); }, removeAttribute(k) { attributes.delete(k); },
      appendChild(v) { this.children.push(v); }, append(...v) { this.children.push(...v); }, insertAdjacentHTML() {}, focus() {},
      querySelector() { return null; }, addEventListener() {}, select() {}
    };
  };
  const document = {
    getElementById(id) { if (!elements.has(id)) elements.set(id,element()); return elements.get(id); },
    head: { appendChild() {} }, createElement: element, addEventListener() {},
    querySelectorAll() { return []; }
  };
  const location = {href:'https://example.test/quiz/',search:'',hash:''};
  const localStorage = { getItem(k) { return storage.get(k) ?? null; },
    setItem(k,v) { storage.set(k,String(v)); }, removeItem(k) { storage.delete(k); } };
  const context = vm.createContext({
    console, document, localStorage, location, window: {location, scrollTo() {}},
    URLSearchParams, btoa: s=>Buffer.from(s,'latin1').toString('base64'), atob:s=>Buffer.from(s,'base64').toString('latin1'),
    confirm:()=>true
  });
  vm.runInContext(source,context);
  const run = code => vm.runInContext(code,context);
  return {run, context, document, location, storage};
}
test('preserves v12 bank, school IDs, categories, and active axis option coordinates', () => {
  const {run}=harness();
  assert.equal(run('QUESTIONS.length'),140);
  assert.equal(run('ACTIVE_QUESTION_INDICES.length'),105);
  assert.equal(run('SCHOOLS.length'),103);
  assert.equal(run('CATHOLIC_FAMILIES.length'),9);
  assert.equal(run('AXES.length'),12);
  assert.ok(run('ACTIVE_QUESTION_INDICES.every(q=>CATEGORIES.filter(c=>c.questions.includes(q)).length===1)'));
  assert.ok(run('AXES.every(a=>DOCTRINE_AXES[a[0]].filter(r=>ACTIVE_QUESTION_INDICES.includes(r.q)).every(r=>r.p.length===QUESTIONS[r.q].options.length && r.p.every(p=>Number.isFinite(p)&&Math.abs(p)<=1)))'));
  assert.ok(run('ACTIVE_QUESTION_INDICES.every(q=>QUESTIONS[q].options.every(o=>Object.keys(o[1]).every(c=>SCHOOL_NAME[c])))'));
});
test('every depth and focus sample is exact, distinct, contains only active questions, and covers all axes and categories', () => {
  const {run}=harness();
  for(const n of [30,60,75,105]) {
    assert.ok(run(`[[],['grace'],['political','orders'],CATEGORIES.map(c=>c.id)].every(f=>{focusCategories=f;return Array.from({length:25}).every(()=>{let s=selectQuestionsForQuiz(${n});return s.length===${n} && new Set(s).size===${n} && s.every(q=>ACTIVE_QUESTION_INDICES.includes(q)) && CATEGORIES.every(c=>c.questions.filter(q=>s.includes(q)).length>=2) && AXES.every(a=>DOCTRINE_AXES[a[0]].some(r=>s.includes(r.q)));})})`));
  }
  assert.ok(run('selectQuestionsForQuiz(105).every(q=>ACTIVE_QUESTION_INDICES.includes(q))'));
});
test('focused categories gain representation without starving others',()=>{
  const {run}=harness();
  assert.ok(run(`(()=>{focusCategories=[];let a=selectQuestionsForQuiz(30).filter(q=>getCategoryForQuestion(q).id==='grace').length;focusCategories=['grace'];let b=selectQuestionsForQuiz(30).filter(q=>getCategoryForQuestion(q).id==='grace').length;return b>a;})()`));
});
test('scoring stays finite; independent axes and all families obey evidence thresholds',()=>{
  const {run}=harness();
  assert.ok(run(`(()=>{selectedQuestions=selectQuestionsForQuiz(105); answers=selectedQuestions.map((q,i)=>i%QUESTIONS[q].options.length); intensities=answers.map((_,i)=>[.8,1,1.2][i%3]);calculateScores();return getAllSchoolResults().every(r=>Number.isFinite(r.normalized)&&r.normalized>=0&&r.normalized<=100)&&getCatholicFamilyResults().every(f=>f.tested>=4&&f.supported>=2)&&AXES.every(a=>axisQuestionCount[a[0]]>0&&Math.abs(axisScores[a[0]])<=axisMaxPossible[a[0]]+1e-9);})()`));
});
test('uncertain, skipped, and single-answer profiles do not force a family match',()=>{
  const {run,document}=harness();
  run('selectedQuestions=selectQuestionsForQuiz(30);answers=selectedQuestions.map((_,i)=>i%2?-1:null);intensities=answers.map(()=>null);showResults()');
  assert.ok(run('getCatholicFamilyResults().length===0'));
  assert.match(document.getElementById('top-match-container').innerHTML,/No supported family match yet/);
  assert.equal((document.getElementById('axes-content').innerHTML.match(/Not measured/g)||[]).length,12);
  assert.doesNotMatch(document.getElementById('timeline-content').innerHTML,/NaN|Infinity/);
  run('answers[0]=0;intensities[0]=1;calculateScores()');
  assert.equal(run('getCatholicFamilyResults().length'),0);
});
test('no non-Catholic code is primary or specialist Catholic',()=>{
  const {run}=harness();
  assert.ok(run('V7_NON_CATHOLIC_CODES.every(c=>isSeparatedBrethren(c)&&!isPrimaryCatholic(c)&&!isSecondaryCatholic(c))'));
});
test('validates malicious or malformed challenge data and accepts retired legacy IDs',()=>{
  const {run}=harness();
  assert.ok(run('validateResponseSet({q:[2,0],a:[0,-1]})!==null'));
  assert.ok(run('[{q:[0,0],a:[0,1]},{q:[-1],a:[0]},{q:[140],a:[0]},{q:[0],a:[999]},{q:[0],a:["0"]},{q:[0],a:[]},{q:[],a:[]},null].every(x=>validateResponseSet(x)===null)'));
  assert.ok(run('(()=>{window._challengeQuestions=[2,0];let s=selectQuestionsForQuiz(30);return s[0]===2&&s[1]===0&&categoryQuestions.scripture.includes(2);})()'));
});
test('challenge links keep answers in fragment; comparison aligns by bank question ID',()=>{
  const {run,location}=harness();
  run('selectedQuestions=[0,5,11];answers=[0,1,-1]');
  const link=run('generateChallengeLink()');
  assert.match(link,/^https:\/\/example\.test\/quiz\/#challenge=/);
  assert.ok(!link.includes('?'));
  location.hash=link.slice(link.indexOf('#'));
  assert.ok(run('checkForChallenge().q.join(",")==="0,5,11"'));
  assert.match(run('renderChallengeComparison({q:[5,0,11],a:[1,0,0]})'),/100%/);
  assert.match(run('renderChallengeComparison({q:[11],a:[0]})'),/No shared settled answers/);
  location.hash='';location.search='?challenge='+encodeURIComponent(Buffer.from(JSON.stringify({q:[2,0],a:[0,1]})).toString('base64'));
  assert.ok(run('checkForChallenge().q[0]===2'));
});
test('save/resume repairs intensity, validates answer lengths and restores flagged IDs',()=>{
  const {run,storage}=harness();
  run('selectedQuestions=[0,5,11];answers=[1,-1,null];intensities=[1.2,null,null];currentQuestion=2;quizLength=3;flaggedQuestions=new Set([5]);saveProgress()');
  assert.ok(run('(()=>{let s=loadProgress();return s.answers[1]===-1&&s.intensities[0]===1.2&&s.flags[0]===5&&s.current===2;})()'));
  storage.set('cq_intensities','[99,99,99]');
  assert.ok(run('loadProgress().intensities[0]===1 && loadProgress().intensities[1]===null'));
  storage.set('cq_answers','[999,-1,null]');
  assert.equal(run('loadProgress()'),null);
  storage.set('cq_answers','[0,-1,null]'); storage.set('cq_time','0');
  assert.equal(run('loadProgress()'),null);
});
test('ordinary settled result renders coverage, rankings and all axes without errors',()=>{
  const {run,document}=harness();
  run('selectedQuestions=selectQuestionsForQuiz(60);answers=selectedQuestions.map(()=>0);intensities=answers.map(()=>1);showResults()');
  assert.match(document.getElementById('coverage-content').innerHTML,/60 \/ 60/);
  assert.equal((document.getElementById('axes-content').innerHTML.match(/doctrine-axis-card/g)||[]).length,12);
  assert.match(document.getElementById('rankings-content').innerHTML,/Primary Catholic Schools/);
  assert.doesNotMatch(document.getElementById('top-match-container').innerHTML,/undefined|NaN/);
});
