const phoneEmoji = '☎️';
let currentSlot = 0;
let foundNumber = null;
let activeStamp = null;
let shiftX = 0;
let shiftY = 0;

const savedSlots = Array.from({ length: 10 }, () => null);

const slotButtons = document.querySelectorAll('.digit-slot');
const slotTitle = document.getElementById('active-slot-label');
const shapeLabel = document.getElementById('detected-shape');
const submitLabel = document.getElementById('submit-num-label');
const canvasBox = document.getElementById('emoji-canvas');
const stampLayer = document.getElementById('emoji-layer');
const makeEmojiBtn = document.getElementById('generate-btn');
const wipeBtn = document.getElementById('clear-btn');
const sendDigitBtn = document.getElementById('submit-digit-btn');

function makeStamp(posX, posY) {
  const stamp = document.createElement('span');
  stamp.className = 'emoji-stamp';
  stamp.textContent = phoneEmoji;
  stamp.style.left = `${posX}px`;
  stamp.style.top = `${posY}px`;

  stamp.addEventListener('pointerdown', (event) => {
    activeStamp = stamp;
    const rect = stamp.getBoundingClientRect();
    shiftX = event.clientX - rect.left;
    shiftY = event.clientY - rect.top;
  });

  stampLayer.appendChild(stamp);
}

makeEmojiBtn.addEventListener('click', () => {
  const box = canvasBox.getBoundingClientRect();
  const x = Math.random() * (box.width * 0.6) + 30;
  const y = Math.random() * (box.height * 0.45) + 20;
  makeStamp(x, y);
  checkShape();
});

window.addEventListener('pointermove', (event) => {
  if (!activeStamp) return;

  const box = canvasBox.getBoundingClientRect();
  let x = event.clientX - box.left - shiftX;
  let y = event.clientY - box.top - shiftY;

  if (x < 0) x = 0;
  if (y < 0) y = 0;
  if (x > box.width - 40) x = box.width - 40;
  if (y > box.height - 80) y = box.height - 80;

  activeStamp.style.left = `${x}px`;
  activeStamp.style.top = `${y}px`;
});

window.addEventListener('pointerup', () => {
  if (!activeStamp) return;
  activeStamp = null;
  checkShape();
});

function checkShape() {
  const stamps = Array.from(stampLayer.querySelectorAll('.emoji-stamp'));
  if (stamps.length < 3) {
    setDetected(null);
    return;
  }

  const coords = stamps.map((item) => ({
    x: item.offsetLeft,
    y: item.offsetTop
  }));

  const minX = Math.min(...coords.map((c) => c.x));
  const maxX = Math.max(...coords.map((c) => c.x));
  const minY = Math.min(...coords.map((c) => c.y));
  const maxY = Math.max(...coords.map((c) => c.y));

  const w = maxX - minX;
  const h = maxY - minY;

  if (h < 30) {
    setDetected(null);
    return;
  }

  if (w / h < 0.25) {
    setDetected('1');
    return;
  }

  const normalized = coords.map((c) => ({
    rx: w > 0 ? (c.x - minX) / w : 0.5,
    ry: (c.y - minY) / h
  }));

  const topCount = normalized.filter((p) => p.ry < 0.25).length;
  const midCount = normalized.filter((p) => p.ry >= 0.35 && p.ry <= 0.65).length;
  const botCount = normalized.filter((p) => p.ry > 0.75).length;
  const leftCount = normalized.filter((p) => p.rx < 0.35).length;
  const rightCount = normalized.filter((p) => p.rx > 0.65).length;

  let guess = null;

  if (topCount >= 2 && rightCount >= 2 && midCount === 0 && botCount === 0) {
    guess = '7';
  } else if (topCount >= 2 && midCount >= 2 && botCount >= 2 && leftCount >= 2 && rightCount >= 2) {
    guess = '8';
  } else if (topCount >= 2 && botCount >= 2 && leftCount >= 2 && rightCount >= 2 && midCount <= 1) {
    guess = '0';
  } else if (topCount >= 2 && midCount >= 1 && botCount >= 2 && rightCount >= 1 && leftCount >= 1) {
    guess = '2';
  } else if (topCount >= 2 && midCount >= 1 && botCount >= 2 && rightCount >= 2) {
    guess = '3';
  } else if (leftCount >= 2 && midCount >= 2 && rightCount >= 2 && botCount === 0) {
    guess = '4';
  } else if (topCount >= 2 && midCount >= 1 && botCount >= 2 && leftCount >= 1) {
    guess = '5';
  } else if (midCount >= 2 && botCount >= 2 && leftCount >= 2) {
    guess = '6';
  } else if (topCount >= 2 && midCount >= 2 && rightCount >= 2) {
    guess = '9';
  }

  setDetected(guess);
}

function setDetected(digit) {
  foundNumber = digit;
  shapeLabel.textContent = digit ? digit : '-';
  submitLabel.textContent = digit ? `#${digit}` : '#?';
}

wipeBtn.addEventListener('click', () => {
  stampLayer.innerHTML = '';
  setDetected(null);
});

sendDigitBtn.addEventListener('click', () => {
  if (!foundNumber) return;

  const box = canvasBox.getBoundingClientRect();
  const stamps = Array.from(stampLayer.querySelectorAll('.emoji-stamp'));

  savedSlots[currentSlot] = {
    digit: foundNumber,
    positions: stamps.map((item) => ({
      px: item.offsetLeft / box.width,
      py: item.offsetTop / box.height
    }))
  };

  drawSlotMini(currentSlot);
  stampLayer.innerHTML = '';
  setDetected(null);

  if (currentSlot < 9) {
    pickSlot(currentSlot + 1);
  }
});

function drawSlotMini(index) {
  const slot = slotButtons[index];
  const holder = slot.querySelector('.slot-content');
  const entry = savedSlots[index];

  holder.innerHTML = '';
  if (!entry) {
    slot.classList.remove('filled');
    return;
  }

  slot.classList.add('filled');
  entry.positions.forEach((pos) => {
    const mini = document.createElement('span');
    mini.className = 'slot-mini-emoji';
    mini.textContent = phoneEmoji;
    mini.style.left = `${pos.px * 100}%`;
    mini.style.top = `${pos.py * 100}%`;
    holder.appendChild(mini);
  });
}

slotButtons.forEach((slot, index) => {
  slot.addEventListener('click', () => {
    pickSlot(index);
  });
});

function pickSlot(index) {
  currentSlot = index;
  slotTitle.textContent = index + 1;

  slotButtons.forEach((slot, i) => {
    slot.classList.toggle('active', i === index);
  });

  stampLayer.innerHTML = '';
  setDetected(null);

  const entry = savedSlots[index];
  if (entry) {
    const box = canvasBox.getBoundingClientRect();
    entry.positions.forEach((pos) => {
      makeStamp(pos.px * box.width, pos.py * box.height);
    });
    checkShape();
  }
}