(() => {
  'use strict';
  const root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const menu=document.querySelector('.menu-toggle'),nav=document.querySelector('.nav');
  const header=document.getElementById('site-header'),hero=document.querySelector('.hero');
  const portrait=document.querySelector('.intro-portrait img'),motionButton=document.querySelector('.motion-toggle');
  const image=document.getElementById('sea-texture'),canvas=document.getElementById('ocean');
  let motion=!reduced.matches,gl=null,program=null,uniforms=null,initialized=false;
  let frame=0,running=false,visible=true,previous=0,elapsed=0,scrollFrame=0;
  function closeMenu(){menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Открыть меню');nav.classList.remove('open');}
  menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');nav.classList.toggle('open',open);});
  nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',closeMenu));
  document.addEventListener('click',e=>{if(!e.target.closest('.header'))closeMenu();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){closeMenu();menu.focus();}});

  function fitNames(){
    document.querySelectorAll('.hero h1,.about-copy h2').forEach(heading=>{
      heading.style.fontSize='';
      const available=heading.clientWidth;
      const measured=Math.max(heading.scrollWidth,...[...heading.querySelectorAll('.title-line>span')].map(span=>span.scrollWidth));
      if(available&&measured>available)heading.style.fontSize=`${parseFloat(getComputedStyle(heading).fontSize)*available/measured*.98}px`;
    });
  }
  if(document.fonts)document.fonts.ready.then(fitNames);
  function updateScroll(){
    scrollFrame=0;
    header.classList.toggle('is-scrolled',scrollY>hero.offsetHeight-90);
    const progress=Math.max(0,Math.min(1,scrollY/Math.max(hero.offsetHeight,1)));
    hero.style.setProperty('--water-shift',motion?`${progress*17}px`:'0px');
    hero.style.setProperty('--hero-copy-y',motion?`${progress*-20}px`:'0px');
    if(motion&&innerWidth>900){const box=portrait.parentElement.getBoundingClientRect();const depth=Math.max(-1,Math.min(1,(innerHeight*.5-box.top-box.height*.5)/innerHeight));portrait.style.setProperty('--portrait-shift',`${depth*14}px`);}
    else portrait.style.setProperty('--portrait-shift','0px');
  }
  addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(updateScroll);},{passive:true});
  const items=document.querySelectorAll('.section-heading,.section-label,.about-copy,.about-photo,.practice-list article,.education-core,.training-year,.visit-steps article,.review-panel,.appointment-layout');
  if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('revealed');observer.unobserve(entry.target);}}),{threshold:.08});items.forEach(item=>{item.classList.add('reveal');observer.observe(item);});root.classList.add('motion-ready');}
  document.querySelectorAll('.button').forEach(button=>button.addEventListener('pointerdown',e=>{if(!motion)return;const box=button.getBoundingClientRect(),ripple=document.createElement('span');ripple.className='button-ripple';ripple.setAttribute('aria-hidden','true');ripple.style.cssText=`--x:${e.clientX-box.left}px;--y:${e.clientY-box.top}px`;button.appendChild(ripple);setTimeout(()=>ripple.remove(),950);}));

  try{gl=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'});}catch(_){}
  function compile(type,source){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);return null;}return shader;}
  function setup(){
    if(initialized||!gl||!image.naturalWidth)return;
    initialized=true;
    const vertex=compile(gl.VERTEX_SHADER,`attribute vec2 a;varying vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`);
    const fragment=compile(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying vec2 uv;uniform sampler2D sea;uniform vec2 size;uniform vec2 imageSize;uniform float time;
      void main(){
        vec2 p=uv;
        float screenRatio=size.x/size.y,photoRatio=imageSize.x/imageSize.y;
        if(screenRatio>photoRatio)p.y=(p.y-.5)*photoRatio/screenRatio+.5;
        else p.x=(p.x-.5)*screenRatio/photoRatio+.5;
        float water=1.-smoothstep(.30,.39,p.y);
        float depth=clamp((.36-p.y)/.36,0.,1.);
        // Distant water has shorter projected wavelengths and less visible lift.
        float distanceScale = mix(2.6, 1.0, depth);
        float phaseA = p.x*9.0 + log(1.0+depth*3.0)*8.0 - time*.78;
        float phaseB = p.x*15.0 - log(1.0+depth*3.0)*13.0 + time*.94;
        float ripple = sin(p.x*42.0 + p.y*57.0*distanceScale - time*1.26);
        float lift = sin(phaseA) + .26*sin(phaseB) + .08*ripple;
        vec2 flow = vec2(.005*cos(phaseA)+.0012*cos(phaseB),.007*lift)
                    * water * smoothstep(0.0,.85,depth);
        vec3 color=texture2D(sea,clamp(p+flow,vec2(.002),vec2(.998))).rgb;
        vec2 sun=vec2(.82+sin(time*.061)*.025,.84+cos(time*.047)*.013);
        vec2 delta=(p-sun)*vec2(1.25,1.7);
        float daylight=exp(-dot(delta,delta)*3.4);
        float breath=sin(time*.19)*.028+sin(time*.073+.7)*.014;
        color*=1.+daylight*breath*1.9;
        color+=vec3(1.,.82,.55)*daylight*(.012+.010*sin(time*.13));
        float luminance=dot(color,vec3(.299,.587,.114));
        float crest=smoothstep(.15,.61,luminance)*water;
        float reflectionX=.75+sin(time*.11)*.035;
        float spread=.12+depth*.34;
        float offset=(p.x-reflectionX)/spread;float reflection=exp(-offset*offset);
        float sheen=pow(.5+.5*sin(phaseA*.81+sin(phaseB)*.6),3.);
        color+=vec3(1.,.88,.66)*crest*reflection*sheen*.135;
        color*=1.+water*sin(phaseB*.63)*.013;
        gl_FragColor=vec4(color,1.);
      }`);
    if(!vertex||!fragment)return;
    program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){program=null;return;}
    gl.useProgram(program);
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    uniforms={size:gl.getUniformLocation(program,'size'),imageSize:gl.getUniformLocation(program,'imageSize'),time:gl.getUniformLocation(program,'time')};
    draw();canvas.classList.add('ready');root.classList.add('webgl-water');start();
  }
  function draw(){
    if(!gl||!program||gl.isContextLost())return;
    const ratio=Math.min(devicePixelRatio||1,innerWidth<700?1:1.25),width=Math.round(canvas.clientWidth*ratio),height=Math.round(canvas.clientHeight*ratio);
    if(!width||!height)return;
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);}
    gl.uniform2f(uniforms.size,width,height);gl.uniform2f(uniforms.imageSize,image.naturalWidth,image.naturalHeight);gl.uniform1f(uniforms.time,elapsed);gl.drawArrays(gl.TRIANGLES,0,6);
  }
  function tick(now){if(!motion||!visible||document.hidden){running=false;previous=0;return;}if(!previous||now-previous>=32){if(previous)elapsed+=Math.min((now-previous)/1000,.1);previous=now;draw();}frame=requestAnimationFrame(tick);}
  function start(){if(program&&motion&&visible&&!document.hidden&&!running){running=true;previous=0;frame=requestAnimationFrame(tick);}}
  function stop(){cancelAnimationFrame(frame);running=false;previous=0;}
  function setMotion(value){motion=Boolean(value);root.classList.toggle('no-motion',!motion);motionButton.setAttribute('aria-pressed',String(motion));motionButton.querySelector('span').textContent=`Движение: ${motion?'вкл.':'выкл.'}`;updateScroll();if(motion)start();else{stop();draw();}}
  motionButton.addEventListener('click',()=>setMotion(motionButton.getAttribute('aria-pressed')!=='true'));
  reduced.addEventListener('change',event=>setMotion(!event.matches));
  image.addEventListener('load',setup,{once:true});if(image.complete&&image.naturalWidth)setup();
  if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)start();else stop();},{threshold:0}).observe(canvas);
  addEventListener('resize',()=>{if(innerWidth>900)closeMenu();fitNames();updateScroll();draw();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else start();});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();stop();canvas.classList.remove('ready');root.classList.remove('webgl-water');});
  const spray=document.querySelector('.spray');
  let lastSplash=-3000;
  function splash(){
    if(!motion || performance.now()-lastSplash<1700)return;
    lastSplash=performance.now();
    spray.classList.add('show');
    setTimeout(()=>spray.classList.remove('show'),780);
  }
  document.querySelectorAll('a[href^="#"],a[target="_blank"]').forEach(a=>a.addEventListener('click',splash));
  if('IntersectionObserver' in window){
    const sections=new IntersectionObserver(entries=>{
      if(scrollY>90 && entries.some(e=>e.isIntersecting))splash();
    },{rootMargin:'-15% 0px -44% 0px'});
    document.querySelectorAll('main section, .training-year').forEach(s=>sections.observe(s));
  }
  fitNames();setMotion(motion);
})();
