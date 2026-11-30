
const $ = id => document.getElementById(id);

const API_BASE = "https://web-index-html-2.onrender.com";
const TOKEN_STORAGE = "bron_app_token";

let vehicles = JSON.parse(localStorage.getItem("bronVehicles") || "[]");
let history = JSON.parse(localStorage.getItem("bronHistory") || "[]");
let aiMessages = [];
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

 if ([...s.options].some(o => o.value === previous)) s.value = previous;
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

function getResultArray(data) {
 if (Array.isArray(data)) return data;
 if (!data || typeof data !== "object") return null;

 const preferred = [
  "articles", "results", "items", "data",
  "articleList", "articleOemList", "content"
 ];

 for (const key of preferred) {
  if (Array.isArray(data[key])) return data[key];
 }

 for (const value of Object.values(data)) {
  if (Array.isArray(value) && value.some(x => x && typeof x === "object")) {
   return value;
  }
 }

 for (const value of Object.values(data)) {
  if (value && typeof value === "object") {
   const found = getResultArray(value);
   if (found) return found;
  }
 }

 return null;
}

function getField(item, names) {
 for (const name of names) {
  const value = item?.[name];
  if (value !== undefined && value !== null && value !== "") {
   if (typeof value === "object") return JSON.stringify(value);
   return String(value);
  }
 }
 return "";
}

function renderCatalogResults(data) {
 const results = getResultArray(data);

 if (!results || results.length === 0) {
  return `
   <div class="card empty">
    Katalog nie zwrócił listy części dla tego numeru.
    Spróbuj sprawdzić numer OEM lub skorzystaj z wyszukiwarek poniżej.
   </div>
   <details class="card">
    <summary>Szczegóły odpowiedzi katalogu</summary>
    <pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify(data, null, 2))}</pre>
   </details>
  `;
 }

 return `
  <div class="card">
   <h3>Wyniki katalogu AutoPartsAPI</h3>
   <p class="muted">Liczba zwróconych pozycji: ${results.length}</p>
  </div>
  ${results.map((item, index) => {
   const name = getField(item, [
    "articleName", "name", "description", "articleDescription",
    "genericArticleDescription", "title"
   ]);

   const number = getField(item, [
    "articleNo", "articleNumber", "articleOemNo",
    "oemNumber", "number", "reference"
   ]);

   const brand = getField(item, [
    "brandName", "brand", "manufacturerName",
    "manufacturer", "supplierName"
   ]);

   const extra = Object.entries(item || {})
    .filter(([key, value]) =>
     value !== null &&
     value !== undefined &&
     typeof value !== "object" &&
     !/image|picture|photo|url|link/i.test(key)
    )
    .slice(0, 10);

   return `
    <div class="card result">
     <h3>${esc(name || "Pozycja katalogowa " + (index + 1))}</h3>
     ${brand ? `<p>Producent: <b>${esc(brand)}</b></p>` : ""}
     ${number ? `<p>Numer: <b>${esc(number)}</b></p>` : ""}
     ${extra.map(([key, value]) => `
      <p class="muted">${esc(key)}: ${esc(value)}</p>
     `).join("")}
    </div>
   `;
  }).join("")}
 `;
}

async function searchCatalog(query) {
 const results = $("partsResults");

 results.innerHTML = `
  <div class="card">
   <b>Łączenie z katalogiem AutoPartsAPI…</b>
   <p class="muted">Pobieranie danych z serwera.</p>
  </div>
 `;

 try {
  const response = await fetch(API_BASE + "/api/parts/search", {
   method: "POST",
   headers: {"Content-Type": "application/json"},
   body: JSON.stringify({query})
  });

  const text = await response.text();
  let data;

  try {
   data = JSON.parse(text);
  } catch {
   throw new Error("Serwer zwrócił nieprawidłową odpowiedź.");
  }

  if (!response.ok || data.ok === false) {
   throw new Error(data.error || data.message || "Błąd HTTP " + response.status);
  }

  return renderCatalogResults(data.data ?? data);
 } catch (error) {
  return `
   <div class="notice">
    <b>Nie udało się pobrać wyników katalogu.</b>
    <p>${esc(error.message)}</p>
    Sprawdź połączenie internetowe i spróbuj ponownie.
   </div>
  `;
 }
}

async function searchParts(query) {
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

 $("partsResults").innerHTML = `
  <div class="card">
   <h3>Wyszukiwanie części</h3>
   <p class="muted">Zapytanie: <b>${esc(q)}</b></p>
   ${car ? `<p class="muted">Samochód: <b>${esc(car)}</b></p>` : ""}
   <p class="muted">
    Katalog AutoPartsAPI wyszukuje po numerze OEM.
    Wyniki nie oznaczają automatycznie potwierdzonej zgodności z pojazdem.
   </p>
  </div>
  <div id="catalogResults"></div>
  <div class="card">
   <h3>Wyszukaj również w sklepach</h3>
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

 const catalogHTML = await searchCatalog(q);
 const catalog = $("catalogResults");
 if (catalog) catalog.innerHTML = catalogHTML;

 renderRecent();
}

function externalPart(q) {
 const vehicle = getSelectedVehicle();
 const car = vehicle
  ? `${vehicle.make} ${vehicle.model} ${vehicle.year || ""} ${vehicle.engine || ""}`
  : "";

 const fullQuery = [q, car].filter(Boolean).join(" ");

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
 if ($("recentCount")) {
  $("recentCount").textContent = history.length + " zapisanych";
 }

 const list = $("recentList");
 if (!list) return;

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
 const list = $("garageList");
 if (!list) return;

 list.innerHTML = vehicles.length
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

 if (scanStream) scanStream.getTracks().forEach(track => track.stop());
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

 $("scanStatus").textContent =
  "Zdjęcie wybrane. Rozpoznawanie obrazu nie jest jeszcze podłączone do serwera.";
}

// BRON AI — połączenie z serwerem Render
function getAppToken() {
 return localStorage.getItem(TOKEN_STORAGE) || "";
}

async function askAI() {
 const q = $("aiQuestion").value.trim();

 if (!q) {
  alert("Wpisz pytanie.");
  return;
 }

 const answerBox = $("aiAnswer");
 answerBox.innerHTML = '<div class="card">Łączenie z BRON AI...</div>';

 // Zachowujemy historię rozmowy w bieżącej sesji.
 aiMessages.push({role:"user", content:q});
 aiMessages = aiMessages.slice(-24);

 let token = getAppToken();

 async function sendRequest() {
  const headers = {"Content-Type":"application/json"};
  if (token) headers["x-app-token"] = token;

  return fetch(API_BASE + "/api/chat", {
   method:"POST",
   headers,
   body:JSON.stringify({
    messages:aiMessages,
    search:false
   })
  });
 }

 try {
  let response = await sendRequest();

  // Jeśli serwer wymaga APP_TOKEN, pytamy o niego w aplikacji.
  if (response.status === 401) {
   const entered = prompt("Serwer wymaga APP_TOKEN. Wpisz wartość ustawioną w Render:");

   if (!entered || !entered.trim()) {
    throw new Error("Nie podano APP_TOKEN.");
   }

   token = entered.trim();
   localStorage.setItem(TOKEN_STORAGE, token);
   response = await sendRequest();
  }

  if (!response.ok) {
   const errorText = await response.text();
   let errorMessage = "Błąd serwera HTTP " + response.status;

   try {
    const errorData = JSON.parse(errorText);
    errorMessage = errorData.error || errorData.message || errorMessage;
   } catch {}

   throw new Error(errorMessage);
  }

  if (!response.body) {
   throw new Error("Serwer nie zwrócił strumienia odpowiedzi.");
  }

  answerBox.innerHTML = '<div class="card"><b>BRON AI</b><p id="aiStreamText"></p><span class="muted">Odpowiadam...</span></div>';

  const output = $("aiStreamText");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";
  let answer = "";

  while (true) {
   const {value, done} = await reader.read();
   if (done) break;

   buffer += decoder.decode(value, {stream:true});
   const lines = buffer.split("\n");
   buffer = lines.pop() || "";

   for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed.startsWith("data:")) continue;

    const dataText = trimmed.slice(5).trim();
    if (!dataText || dataText === "[DONE]") continue;

    try {
     const data = JSON.parse(dataText);
     const chunk = data.t ?? data.text ?? data.delta?.text ?? "";

     if (chunk) {
      answer += chunk;
      output.textContent = answer;
     }

     if (data.error) {
      throw new Error(data.error);
     }
    } catch (e) {
     if (e instanceof Error && e.message !== "Unexpected end of JSON input") {
      if (e.message && !e.message.includes("JSON")) throw e;
     }
    }
   }
  }

  if (!answer.trim()) {
   throw new Error("BRON AI zwrócił pustą odpowiedź.");
  }

  aiMessages.push({role:"assistant", content:answer.trim()});
  aiMessages = aiMessages.slice(-24);

  const status = answerBox.querySelector(".muted");
  if (status) status.textContent = "Odpowiedź BRON AI";

 } catch (error) {
  // Usuwamy ostatnie pytanie z historii, jeżeli nie otrzymano odpowiedzi.
  if (aiMessages.length && aiMessages[aiMessages.length - 1].role === "user") {
   aiMessages.pop();
  }

  answerBox.innerHTML =
   '<div class="notice"><b>BRON AI — błąd połączenia</b><p>' +
   esc(error.message || error) +
   '</p></div>';
 }
}

function saveApi() {
 alert("BRON AI korzysta teraz z wbudowanego serwera Render. Nie musisz wpisywać osobnego adresu API.");
}

function exportData() {
 const blob = new Blob(
  [JSON.stringify({vehicles, history}, null, 2)],
  {type:"application/json"}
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
  "&":"&amp;",
  "<":"&lt;",
  ">":"&gt;",
  '"':"&quot;",
  "'":"&#39;"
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
