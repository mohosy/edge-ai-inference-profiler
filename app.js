const modelInput = document.getElementById("modelInput");
const batchInput = document.getElementById("batchInput");
const quantSelect = document.getElementById("quantSelect");
const deviceSelect = document.getElementById("deviceSelect");
const thermalInput = document.getElementById("thermalInput");

const modelValue = document.getElementById("modelValue");
const batchValue = document.getElementById("batchValue");
const thermalValue = document.getElementById("thermalValue");

const profileBtn = document.getElementById("profileBtn");
const sweepBtn = document.getElementById("sweepBtn");

const latencyText = document.getElementById("latencyText");
const throughputText = document.getElementById("throughputText");
const powerText = document.getElementById("powerText");
const effText = document.getElementById("effText");

const canvas = document.getElementById("frontier");
const ctx = canvas.getContext("2d");
const table = document.getElementById("table");

let history = [];

function quantFactor(q) {
  if (q === "fp32") return { speed: 1, power: 1, acc: 1 };
  if (q === "fp16") return { speed: 1.35, power: 0.86, acc: 0.995 };
  if (q === "int8") return { speed: 2.05, power: 0.62, acc: 0.985 };
  return { speed: 2.65, power: 0.49, acc: 0.967 };
}

function deviceFactor(d) {
  if (d === "cpu") return { speed: 1, power: 1.2 };
  if (d === "gpu") return { speed: 2.2, power: 1.8 };
  return { speed: 2.8, power: 1.35 };
}

function runProfile(overrideQuant = null) {
  const model = Number(modelInput.value);
  const batch = Number(batchInput.value);
  const quant = overrideQuant ?? quantSelect.value;
  const device = deviceSelect.value;
  const thermal = Number(thermalInput.value);

  const qf = quantFactor(quant);
  const df = deviceFactor(device);

  const baseWork = model * (0.8 + batch * 0.06);
  const latency = (baseWork / (df.speed * qf.speed * 34)) * (1.3 - thermal * 0.28) + Math.random() * 3.5;
  const throughput = Math.max(0.1, (batch * 1000) / latency);
  const power = (12 + model * 0.055 + batch * 0.3) * df.power * qf.power * (1.4 - thermal * 0.4);

  const efficiency = throughput / power;

  const result = {
    quant,
    latency,
    throughput,
    power,
    efficiency,
  };

  history.push(result);
  if (history.length > 90) history.shift();

  latencyText.textContent = `${latency.toFixed(2)} ms`;
  throughputText.textContent = `${throughput.toFixed(1)} inf/s`;
  powerText.textContent = `${power.toFixed(1)} W`;
  effText.textContent = efficiency.toFixed(3);

  draw();
  return result;
}

function draw() {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#071513";
  ctx.fillRect(0, 0, w, h);

  if (!history.length) return;

  const minL = Math.min(...history.map((p) => p.latency)) * 0.9;
  const maxL = Math.max(...history.map((p) => p.latency)) * 1.1;
  const minT = Math.min(...history.map((p) => p.throughput)) * 0.9;
  const maxT = Math.max(...history.map((p) => p.throughput)) * 1.1;

  const pad = 40;

  function sx(v) {
    return pad + ((v - minL) / (maxL - minL + 1e-9)) * (w - pad * 2);
  }
  function sy(v) {
    return h - pad - ((v - minT) / (maxT - minT + 1e-9)) * (h - pad * 2);
  }

  ctx.strokeStyle = "rgba(160,230,215,0.2)";
  for (let i = 0; i <= 6; i += 1) {
    const x = pad + (i / 6) * (w - pad * 2);
    const y = pad + (i / 6) * (h - pad * 2);

    ctx.beginPath();
    ctx.moveTo(x, pad);
    ctx.lineTo(x, h - pad);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(w - pad, y);
    ctx.stroke();
  }

  history.forEach((p) => {
    const x = sx(p.latency);
    const y = sy(p.throughput);
    const radius = 3 + Math.min(6, p.efficiency * 1.7);

    let color = "#9ee8d8";
    if (p.quant === "int8") color = "#ffd166";
    if (p.quant === "int4") color = "#ff8fb0";

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });

  ctx.fillStyle = "#d8f5ee";
  ctx.font = "12px monospace";
  ctx.fillText("Latency (ms)", w / 2 - 32, h - 12);
  ctx.save();
  ctx.translate(15, h / 2 + 30);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Throughput (inf/s)", 0, 0);
  ctx.restore();
}

function runSweep() {
  table.innerHTML = "";
  const quants = ["fp32", "fp16", "int8", "int4"];

  quants.forEach((q) => {
    const r = runProfile(q);
    const row = document.createElement("div");
    row.className = "item";
    row.innerHTML = `<strong>${q.toUpperCase()}</strong> | latency ${r.latency.toFixed(2)} ms | throughput ${r.throughput.toFixed(1)} inf/s | power ${r.power.toFixed(1)} W | eff ${r.efficiency.toFixed(3)}`;
    table.appendChild(row);
  });
}

function syncLabels() {
  modelValue.textContent = modelInput.value;
  batchValue.textContent = batchInput.value;
  thermalValue.textContent = Number(thermalInput.value).toFixed(2);
}

[modelInput, batchInput, thermalInput].forEach((el) => {
  el.addEventListener("input", syncLabels);
});

profileBtn.addEventListener("click", () => runProfile());
sweepBtn.addEventListener("click", runSweep);

syncLabels();
runProfile();
