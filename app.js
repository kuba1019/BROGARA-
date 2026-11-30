
const $ = id => document.getElementById(id);

const sampleParts = [
 {name:"Filtr oleju",brand:"MANN-FILTER",number:"W 7015",category:"Filtry",note:"Sprawdź zastosowanie po VIN."},
 {name:"Filtr powietrza",brand:"Bosch",number:"F 026 400 123",category:"Filtry",note:"Sprawdź wymiary i zastosowanie."},
 {name:"Klocki hamulcowe przednie",brand:"ATE",number:"13.0460-7292.2",category:"Hamulce",note:"Dobór zależy od układu hamulcowego."},
 {name:"Świeca zapłonowa",brand:"NGK",number:"97237",category:"Silnik",note:"Sprawdź kod silnika."},
 {name:"Czujnik ABS",brand:"Bosch",number:"0265007890",category:"Elektronika",note:"Potwierdź zgodność z pojazdem."},
 {name:"Pasek wielorowkowy",brand:"ContiTech",number:"6PK1693",category:"Napęd",note:"Długość zależy od wersji silnika."}
];

let vehicles = JSON.parse(localStorage.getItem("bronVehicles") || "[]");
let history = JSON.parse(localStorage.getItem("bronHistory") || "[]");
let scanStream = null;
let scanTimer = null;

function showPage(id) {
 document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
 if ($(id)) $(id).classList.add("active");

 document.querySelectorAll(".tab").forEach(t => {
  t.classList.toggle("active", t.dataset.page === id);
 });

 if (id === "garage") renderGarage();
 if (id === "home") renderRecent();
 if (id === "search") renderVehicleFilter();

 window.scrollTo(0, 0);
}

function renderVehicleFilter() {
 const s = $("vehicleFilter");
 if (!s) return;

 const previous = s.value;
 s.innerHTML = '<option value="">Wszystkie samochody</option>' +
  vehicles.map((v, i) =>
   `<option value="${i}">${esc(v.make)} ${esc(v.model)} ${esc(v.year)}</option>`
  ).join("");

 if ([...s.options].some(o => o.value === previous)) {
  s.value = previous;
 }
}

function getSelectedVehicle() {
 const s = $("vehicleFilter");
 if (!s || s.value === "") return null;
 return vehicles[Number(s.value)] || null;
}

function buildSearchLinks(query) {
 const q = encodeURIComponent(query);

 return [
  {name:"Google",url:"https://www.google.com/search?q=" + q + "+części+samochodowe"},
  {name:"Google Zakupy",url:"https://www.google.com/search?tbm=shop&q=" + q},
  {name:"Bing",url:"https://www.bing.com/search?q=" + q + "+car+parts"},
  {name:"Allegro",url:"https://allegro.pl/listing?string=" + q},
  {name:"Ceneo",url:"https://www.ceneo.pl/;szukaj-" + q},
  {name:"AUTODOC",url:"https://www.google.com/search?q=site%3Aautodoc.pl+" + q}
 ];
}

function searchParts(query) {
 const q = (query ?? $("q").value).trim();

 if (!q) {
  $("partsResults").innerHTML =
   '<div class="empty">Wpisz nazwę części lub numer katalogowy.</div>';
  return;
 }

 $("q").value = q;

 history.unshift(q);
 history = [...new Set(history)].slice(0, 12);
 localStorage.setItem("bronHistory", JSON.stringify(history));

 const vehicle = getSelectedVehicle();

 const car = vehicle
  ? `${vehicle.make} ${vehicle.model} ${vehicle.year || ""} ${vehicle.engine || ""}`.trim()
  : "";

 const fullQuery = [q, car].filter(Boolean).join(" ");
 const links = buildSearchLinks(fullQuery);

 const found = sampleParts.filter(p =>
  (p.name + " " + p.brand + " " + p.number + " " + p.category)
   .toLowerCase().includes(q.toLowerCase())
 );

 let html = `
  <div class="card">
   <h3>Wyszukiwanie internetowe</h3>
   <p class="muted">Szukana część: <b>${esc(q)}</b></p>
   ${car ? `<p class="muted">Samochód: ${esc(car)}</p>` : ""}
   <div class="notice">
    Wybierz serwis, aby zobaczyć aktualne wyniki wyszukiwania.
    Zgodność części trzeba potwierdzić po numerze OEM i danych pojazdu.
   </div>
   <b>Dostępne źródła</b>
   ${links.map(link => `
    <a class="btn secondary"
       style="display:block;text-align:center;text-decoration:none;margin:9px 0"
       href="${link.url}"
       target="_blank"
       rel="noopener noreferrer">
       ${link.name} ↗
    </a>
   `).join("")}
  </div>
 `;

 if (found.length) {
  html += '<div class="card"><b>Dopasowania w katalogu przykładowym</b></div>';

  html += found.map(p => `
   <div class="card result">
    <div>
     <h3>${esc(p.name)}</h3>
     <p>
      ${esc(p.brand)} • ${esc(p.category)}<br>
      Numer: <b>${esc(p.number)}</b><br>
      ${esc(p.note)}
     </p>
    </div>
   </div>
  `).join("");
 }

 $("partsResults").innerHTML = html;
 renderRecent();
}

function externalPart(q) {
 const vehicle = getSelectedVehicle();
 const car = vehicle
  ? `${vehicle.make} ${vehicle.model} ${vehicle.year || ""} ${vehicle.engine || ""}`
  : "";

 const fullQuery = [decodeURIComponent(q), car].filter(Boolean).join(" ");
 window.open(
  "https://www.google.com/search?q=" +
  encodeURIComponent(fullQuery + " części samochodowe"),
  "_blank",
  "noopener"
 );
}

function searchExternal() {
 const q = $("q").value.trim();
 if (!q) {
  alert("Najpierw wpisz nazwę lub numer części.");
  return;
 }
 searchParts(q);
}

function renderRecent() {
 $("recentCount").textContent = history.length + " zapisanych";

 const list = $("recentList");
 list.className = history.length ? "card" : "card empty";

 if (!history.length) {
  list.textContent = "Nie ma jeszcze historii wyszukiwania.";
  return;
 }

 list.innerHTML = "";

 history.forEach(item => {
  const button = document.createElement("button");
  button.className = "btn ghost small";
  button.style.margin = "3px";
  button.textContent = item;
  button.addEventListener("click", () => {
   $("q").value = item;
   showPage("search");
   searchParts(item);
  });
  list.appendChild(button);
 });
}

function addVehicle() {
 const make = $("make").value.trim();
 const model = $("model").value.trim();
 const year = $("year").value.trim();
 const engine = $("engine").value.trim();
 const vin = $("vin").value.trim().toUpperCase();

 if (!make || !model) {
  alert("Podaj markę i model.");
  return;
 }

 if (vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) {
  alert("VIN powinien mieć 17 znaków (bez I, O i Q).");
  return;
 }

 vehicles.push({make, model, year, engine, vin});
 localStorage.setItem("bronVehicles", JSON.stringify(vehicles));

 ["make", "model", "year", "engine", "vin"].forEach(id => {
  $(id).value = "";
 });

 renderGarage();
 renderVehicleFilter();
}

function renderGarage() {
 $("garageList").innerHTML = vehicles.length
  ? vehicles.map((v, i) => `
   <div class="card">
    <div class="row">
     <b>${esc(v.make)} ${esc(v.model)}</b>
     <button class="btn ghost small" onclick="removeVehicle(${i})">Usuń</button>
    </div>
    <p class="muted">
     ${esc(v.year || "Rok niepodany")} •
     ${esc(v.engine || "Silnik niepodany")}
    </p>
    ${v.vin ? `<div class="tagline">VIN: ${esc(v.vin)}</div>` : ""}
   </div>
  `).join("")
  : '<div class="empty">Nie dodano jeszcze samochodu.</div>';
}

function removeVehicle(i) {
 vehicles.splice(i, 1);
 localStorage.setItem("bronVehicles", JSON.stringify(vehicles));
 renderGarage();
 renderVehicleFilter();
}

async function startScan() {
 if (!navigator.mediaDevices?.getUserMedia) {
  $("scanStatus").textContent = "Przeglądarka nie udostępnia aparatu.";
  return;
 }

 if (!("BarcodeDetector" in window)) {
  $("scanStatus").textContent =
   "Ta przeglądarka nie obsługuje automatycznego odczytu kodów. Wpisz numer ręcznie.";
  return;
 }

 try {
  scanStream = await navigator.mediaDevices.getUserMedia({
   video: {facingMode: {ideal: "environment"}},
   audio: false
  });

  $("video").srcObject = scanStream;
  $("video").style.display = "block";
  await $("video").play();

  const detector = new BarcodeDetector({
   formats: ["code_128", "ean_13", "ean_8", "upc_a", "upc_e", "qr_code", "data_matrix"]
  });

  scanTimer = setInterval(async () => {
   try {
    const codes = await detector.detect($("video"));
    if (codes.length) {
     $("scanValue").value = codes[0].rawValue;
     $("scanStatus").textContent = "Odczytano kod: " + codes[0].rawValue;
     stopScan();
    }
   } catch (e) {}
  }, 500);

  $("scanStatus").textContent = "Skieruj aparat na kod kreskowy.";
 } catch (e) {
  $("scanStatus").textContent = "Nie udało się uruchomić aparatu: " + e.message;
 }
}

function stopScan() {
 if (scanTimer) clearInterval(scanTimer);
 scanTimer = null;

 if (scanStream) {
  scanStream.getTracks().forEach(track => track.stop());
 }
 scanStream = null;

 $("video").style.display = "none";
}

function useScannedCode() {
 const val = $("scanValue").value.trim();

 if (!val) {
  alert("Wpisz lub zeskanuj numer.");
  return;
 }

 $("q").value = val;
 showPage("search");
 searchParts(val);
}

function previewPhoto(e) {
 const file = e.target.files?.[0];
 if (!file) return;

 const url = URL.createObjectURL(file);
 $("photoPreview").src = url;
 $("photoPreview").style.display = "block";
}

async function sendPhotoToAI() {
 const file = $("partPhoto").files?.[0];

 if (!file) {
  alert("Najpierw wybierz zdjęcie części.");
  return;
 }

 const api = localStorage.getItem("bronApiUrl");

 $("scanStatus").textContent = api
  ? "Zdjęcie wybrane. Obecny endpoint musi obsługiwać przesyłanie i analizę obrazów."
  : "Zdjęcie jest gotowe. Do rozpoznawania potrzebny jest serwer AI obsługujący obrazy.";
}

async function askAI() {
 const q = $("aiQuestion").value.trim();

 if (!q) {
  alert("Wpisz pytanie.");
  return;
 }

 const api = localStorage.getItem("bronApiUrl");

 $("aiAnswer").innerHTML =
  '<div class="card">Analizuję zapytanie…</div>';

 if (api) {
  try {
   const response = await fetch(api, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({message: q})
   });

   if (!response.ok) throw Error("HTTP " + response.status);

   const data = await response.json();

   $("aiAnswer").innerHTML =
    '<div class="card">' +
    esc(data.reply || data.answer || JSON.stringify(data)) +
    '</div>';

   return;
  } catch (e) {
   $("aiAnswer").innerHTML =
    '<div class="notice">Nie udało się połączyć z API: ' +
    esc(e.message) + '</div>';
   return;
  }
 }

 $("aiAnswer").innerHTML = `
  <div class="card">
   <b>BRON AI – tryb demonstracyjny</b>
   <p class="muted">
    Do prawdziwego asystenta potrzebny jest skonfigurowany serwer AI.
   </p>
   <p class="muted"><b>Twoje pytanie:</b> ${esc(q)}</p>
   <p class="muted">
    Przy doborze części sprawdź numer OEM, VIN i kod silnika.
   </p>
  </div>
 `;
}

function saveApi() {
 const url = $("apiUrl").value.trim();

 if (url && !/^https:\/\//i.test(url)) {
  alert("Adres API musi zaczynać się od https://");
  return;
 }

 localStorage.setItem("bronApiUrl", url);
 alert("Adres API zapisany.");
}

function exportData() {
 const blob = new Blob(
  [JSON.stringify({vehicles, history}, null, 2)],
  {type: "application/json"}
 );

 const a = document.createElement("a");
 a.href = URL.createObjectURL(blob);
 a.download = "bron-parts-data.json";
 a.click();
 URL.revokeObjectURL(a.href);
}

function clearData() {
 if (!confirm("Usunąć zapisane samochody i historię?")) return;

 localStorage.removeItem("bronVehicles");
 localStorage.removeItem("bronHistory");

 vehicles = [];
 history = [];

 renderGarage();
 renderRecent();
 renderVehicleFilter();
}

function esc(value) {
 return String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
 }[c]));
}

if ("serviceWorker" in navigator) {
 window.addEventListener("load", () => {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
 });
}

renderRecent();
renderGarage();
renderVehicleFilter();

const savedApi = localStorage.getItem("bronApiUrl");
if (savedApi) $("apiUrl").value = savedApi;
