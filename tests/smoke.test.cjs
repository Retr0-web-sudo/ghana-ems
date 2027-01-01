const {JSDOM,VirtualConsole}=require('jsdom');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const root=path.join(__dirname,'..');

function open(relative,{thin=false}={}){
  const errors=[];
  const virtualConsole=new VirtualConsole();
  // jsdom 20 does not support every modern CSS at-rule. This suite tests DOM interactions, not layout.
  virtualConsole.on('jsdomError',e=>{if(e.message!=='Could not parse CSS stylesheet')errors.push(e.message);});
  const dom=new JSDOM(readFileSync(path.join(root,relative),'utf8'),{
    runScripts:'dangerously', virtualConsole, pretendToBeVisual:true,
    beforeParse(window){
      window.matchMedia=()=>({matches:true});
      window.IntersectionObserver=undefined; // fallback path
      // Canvas is cosmetic; stub in jsdom, which cannot render it.
      if(thin)window.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){}});
    }
  });
  return {dom,document:dom.window.document,errors};
}

for(const relative of ['showcase.html','showcase/index.html']){
  test(relative+' — labelled, manually navigable simulation',()=>{
    const {dom,document:d,errors}=open(relative);
    try{
      assert.match(d.querySelector('.demo-disclaimer').textContent,/Design simulation only/);
      const next=d.getElementById('demoNext'),prev=d.getElementById('demoPrev');
      assert.equal(prev.disabled,true); assert.equal(next.disabled,false);
      const active=()=>d.querySelector('.demo-step.on').dataset.step;
      assert.equal(active(),'0');
      for(let step=1;step<6;step++){
        next.click(); assert.equal(active(),String(step));
        assert.equal(d.getElementById('demoPosition').textContent,`Step ${step+1} of 6`);
      }
      assert.equal(next.disabled,true); next.click(); assert.equal(active(),'5');
      for(let step=4;step>=0;step--){prev.click(); assert.equal(active(),String(step));}
      assert.equal(prev.disabled,true); prev.click(); assert.equal(active(),'0');
      assert.equal(d.querySelector('.demo-status .rec').textContent,'SIMULATION');
      const menu=d.getElementById('menuBtn');menu.click();
      assert.equal(menu.getAttribute('aria-expanded'),'true');
      assert.equal(menu.getAttribute('aria-label'),'Close menu');
      d.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape'}));
      assert.equal(menu.getAttribute('aria-expanded'),'false');
      assert.equal(d.activeElement,menu);
      assert.deepEqual(errors,[]);
    }finally{dom.window.close();}
  });
}

test('thin-client role tabs support keyboard and ARIA state',()=>{
  const {dom,document:d,errors}=open('prototypes/index.html',{thin:true});
  try{
    assert.match(d.querySelector('.sim-notice').textContent,/Design simulation only/);
    const crews=d.getElementById('tab-crew'),ops=d.getElementById('tab-ops'),ed=d.getElementById('tab-ed');
    function key(tab,k){tab.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:k,bubbles:true}));}
    crews.focus();key(crews,'ArrowRight');
    assert.equal(ops.getAttribute('aria-selected'),'true'); assert.equal(d.activeElement,ops);
    assert.equal(d.getElementById('c-ops').classList.contains('on'),true);
    key(ops,'End');assert.equal(d.activeElement,ed);
    assert.equal(d.getElementById('c-ed').classList.contains('on'),true);
    key(ed,'Home');assert.equal(d.activeElement,crews);
    assert.equal(d.getElementById('c-crew').classList.contains('on'),true);
    assert.equal(d.querySelectorAll('.client.on').length,1);
    assert.deepEqual(errors,[]);
  }finally{dom.window.close();}
});
