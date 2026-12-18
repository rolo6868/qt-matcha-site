const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require('node:path').join(__dirname, '../js/refresh.js'), 'utf8');

function setup(name, reduced = false) {
  let observe, offer = false, image;
  const doc = new EventTarget();
  const video = {
    dataset: {file: 'motion/' + name + '.mp4'},
    currentTime: 0, starts: [], paused: true, readyState: 2,
    hasAttribute() { return !!this.src; },
    play() {
      this.starts.push(this.currentTime);
      this.paused = false;
      this.onplaying();
      return Promise.resolve();
    },
    pause() { this.paused = true; this.onpause(); },
    after(img) { image = img; }
  };
  const button = {setAttribute() {}};
  const root = {
    dataset: {reel: name}, classList: {toggle() {}},
    closest: () => null,
    querySelector: selector => selector === 'video' ? video : button
  };
  doc.documentElement = {dataset: {}};
  doc.querySelectorAll = selector => selector === '.reel' ? [root] : [];
  doc.querySelector = () => offer ? {} : null;
  vm.runInNewContext(source, {
    document: doc, window: new EventTarget(), navigator: {},
    matchMedia: () => Object.assign(new EventTarget(), {matches: reduced}),
    IntersectionObserver: class {constructor(cb) {observe = cb;} observe() {}},
    Image: class {remove() {image = null;}}
  });
  return {
    video, button, image: () => image,
    view(visible) {observe([{intersectionRatio: Number(visible), isIntersecting: visible > 0}]);},
    setOffer(open) {
      offer = open;
      doc.dispatchEvent(new Event(open ? 'qt:intro' : 'qt:intro-dismiss'));
    }
  };
}

test('closing the offer restarts the lid pop instead of resuming at the open pose', () => {
  const scene = setup('lineup');
  scene.view(true);
  scene.video.currentTime = 2.1;
  scene.setOffer(true);
  assert.ok(scene.video.paused);
  scene.setOffer(false);
  assert.deepEqual(scene.video.starts, [0, 0]);
  assert.equal(scene.image(), undefined);
});

test('packet reel loops in view, replays on return and respects manual pause', () => {
  const scene = setup('trio');
  scene.view(true);
  assert.equal(scene.video.loop, true);
  scene.video.currentTime = 4.9;
  scene.view(false);
  assert.ok(scene.video.paused);
  scene.view(true);
  assert.deepEqual(scene.video.starts, [0, 0]);
  scene.button.onclick();
  scene.view(false);
  scene.view(true);
  assert.ok(scene.video.paused);
  assert.equal(scene.video.starts.length, 2);
});

test('a playback rejection switches to the matching animation only while visible', async () => {
  const scene = setup('trio');
  scene.video.play = () => Promise.reject(new Error('autoplay blocked'));
  scene.view(true);
  await Promise.resolve();
  assert.equal(scene.image().src, 'motion/trio-loop.webp');
  scene.view(false);
  assert.equal(scene.image(), null);
});

test('reduced motion prevents automatic video and image playback on dismissal', () => {
  const scene = setup('lineup', true);
  scene.view(true);
  scene.setOffer(true);
  scene.setOffer(false);
  assert.equal(scene.video.starts.length, 0);
  assert.equal(scene.image(), undefined);
});

test('the featured trio only rewinds after fully leaving the screen', () => {
  const scene = setup('trio');
  scene.view(0.1);
  assert.equal(scene.video.starts.length, 0);
  scene.view(0.3);
  scene.video.currentTime = 2;
  scene.view(0.2);
  scene.view(0.4);
  assert.equal(scene.video.currentTime, 2);
  assert.equal(scene.video.starts.length, 1);
  scene.view(0);
  assert.ok(scene.video.paused);
  assert.equal(scene.video.currentTime, 0);
});
