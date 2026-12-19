const SUPABASE_URL = "https://xfllqdxoyrbxwiqmojiw.supabase.co";
const SUPABASE_KEY = "sb_publishable_w7Y1c9NalGrO6LnA_E_yEQ_SecDwgRj";
const STORAGE_KEY = "shaadi_se_seva_foods";
const STATS_STORAGE_KEY = "shaadi_se_seva_stats";

const DEFAULT_FOODS = [
  {
    food: "Paneer, Dal, Roti",
    people: 50,
    place: "Royal Orchid Lawn, Nashik",
    phone: "+91 98230 45120",
    expiry: "Tonight, 11:30 PM",
    claimed: false
  },
  {
    food: "Pulao, Gulab Jamun",
    people: 30,
    place: "Shubham Banquet, Pune",
    phone: "+91 97654 12890",
    expiry: "Within 3 Hours",
    claimed: false
  },
  {
    food: "Veg Biryani, Boondi Raita, Jalebi",
    people: 90,
    place: "Saffron Courtyard, Jaipur",
    phone: "+91 99102 66418",
    expiry: "Within 4 Hours",
    claimed: true
  }
];

let foods = DEFAULT_FOODS.map((item) => ({ ...item }));

let activeFilter = "all";
let searchText = "";
let sessionDonorsAdded = 0;
let sessionNgosClaimed = 0;
let sessionMealsClaimed = 0;
let toastTimer = null;

const BASE_MEALS_SAVED = 0;
const BASE_DONORS = 0;
const BASE_NGOS = 0;

function saveFoods() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(foods));
    localStorage.setItem(
      STATS_STORAGE_KEY,
      JSON.stringify({
        donorsAdded: sessionDonorsAdded,
        ngosClaimed: sessionNgosClaimed,
        mealsClaimed: sessionMealsClaimed
      })
    );
  } catch (err) {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

async function loadFoods() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/donations?select=*&order=created_at.desc`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
    });
    if (!res.ok) throw new Error("load failed");
    const rows = await res.json();
    const dbFoods = rows.map(r => ({
      id: r.id, food: r.food_item, people: Number(r.quantity) || 0,
      place: r.address, phone: r.phone, expiry: r.pickup_time,
      claimed: r.status === "Claimed", created_at: r.created_at
    }));
    foods = dbFoods;
    sessionDonorsAdded = dbFoods.length;
    sessionNgosClaimed = dbFoods.filter(f => f.claimed).length;
    sessionMealsClaimed = dbFoods.filter(f => f.claimed).reduce((a,f)=>a+f.people,0);
  } catch (err) {
    foods = [];
  }
  updateStats();
  renderList();
  updateRescueBox();
}

function formatPosted(createdAt) {
  if (!createdAt) return "Sample listing";
  const diffMin = Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000);
  const time = new Date(createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  if (diffMin < 1) return `Abhi abhi post hua (${time})`;
  if (diffMin < 60) return `${diffMin} min pehle post hua (${time})`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs} ghante pehle post hua (${time})`;
  return `${Math.floor(hrs/24)} din pehle post hua (${time})`;
}

function countdownText(expiry) {
  const t = new Date(expiry).getTime();
  if (isNaN(t)) return "Best before: " + expiry;
  let diff = t - Date.now();
  if (diff <= 0) return "⛔ Time khatam ho gaya";
  const h = Math.floor(diff / 3600000), m = Math.floor(diff % 3600000 / 60000), sec = Math.floor(diff % 60000 / 1000);
  return `⏳ ${h}h ${String(m).padStart(2,"0")}m ${String(sec).padStart(2,"0")}s bacha hai`;
}
function expiryTime(item) {
  const text = String(item.expiry || "");
  if (text.includes("T") && !isNaN(new Date(text).getTime())) return new Date(text).getTime();
  const within = text.match(/within\s*(\d+)\s*(hour|hr)/i);
  if (within && item.created_at) return new Date(item.created_at).getTime() + Number(within[1]) * 3600000;
  const clock = text.match(/(\d{1,2})[:.](\d{2})\s*(am|pm)?/i);
  if (clock) {
    let h = Number(clock[1]); const m = Number(clock[2]); const ap = (clock[3] || "").toLowerCase();
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    const d = new Date(); d.setHours(h, m, 0, 0);
    if (/tomorrow/i.test(text)) d.setDate(d.getDate() + 1);
    return d.getTime();
  }
  return NaN;
}
function badgeTextFor(item) {
  const t = expiryTime(item);
  if (isNaN(t)) return "🍛 Food Expire: " + item.expiry;
  const diff = t - Date.now();
  if (diff <= 0) return "⛔ Food Expired";
  const h = Math.floor(diff / 3600000), m = Math.floor(diff % 3600000 / 60000);
  return h > 0 ? `🍛 Food Expire in ${h} hr ${m} min` : `🍛 Food Expire in ${m} min`;
}

function badgeText(expiry) {
  const t = new Date(expiry).getTime();
  if (isNaN(t)) return "🍛 Food Expire: " + expiry;
  let diff = t - Date.now();
  if (diff <= 0) return "⛔ Food Expired";
  const h = Math.floor(diff / 3600000), m = Math.floor(diff % 3600000 / 60000), sec = Math.floor(diff % 60000 / 1000);
  return h > 0 ? `🍛 Food Expire in ${h} hr ${m} min` : `🍛 Food Expire in ${m} min ${sec} sec`;
}
function tickCountdowns() {
  document.querySelectorAll("[data-expiry-badge]").forEach(el => {
    const it = { expiry: el.dataset.expiryBadge, created_at: el.dataset.created || null };
    el.textContent = badgeTextFor(it);
    const diff = expiryTime(it) - Date.now();
    el.style.background = diff <= 0 ? "#6b7280" : diff < 1800000 ? "#dc2626" : "#ea580c";
  });
  document.querySelectorAll("[data-expiry]").forEach(el => {
    el.textContent = countdownText(el.dataset.expiry);
    const diff = new Date(el.dataset.expiry).getTime() - Date.now();
    el.style.color = diff < 1800000 ? "#dc2626" : "";
    el.style.fontWeight = diff < 1800000 ? "800" : "";
  });
}
setInterval(tickCountdowns, 1000);

// ===== Live Rescue Alert box: sabse pehle expire hone wala, ek-ek karke =====
let rescueIdx = 0;
let rescuePauseUntil = 0;
function rescueNav(dir){ rescueIdx += dir; if (rescueIdx < 0) rescueIdx = 9999; rescuePauseUntil = Date.now() + 12000; updateRescueBox(); }
function rescueBoxEl() {
  if (window.__rescueBox && document.contains(window.__rescueBox)) return window.__rescueBox;
  const els = [...document.querySelectorAll("div,section,article")];
  const cands = els.filter(e => e.textContent.includes("Live Rescue Alert") && (e.textContent.includes("Royal Thali") || e.textContent.includes("NGO Volunteer")));
  if (!cands.length) return null;
  cands.sort((a, b) => a.textContent.length - b.textContent.length);
  window.__rescueBox = cands[0];
  return window.__rescueBox;
}
function updateRescueBox() {
  const box = rescueBoxEl();
  if (!box) return;
  const list = foods.map((item, index) => ({ item, index, t: expiryTime(item) }))
    .filter(x => !x.item.claimed && !isNaN(x.t) && x.t > Date.now() && x.t - Date.now() <= 4 * 3600000)
    .sort((a, b) => a.t - b.t);
  if (!list.length) {
    box.innerHTML = `<div style="padding:6px 2px"><span style="background:#ffedd5;color:#c2410c;font-weight:800;font-size:13px;padding:6px 12px;border-radius:999px">Live Rescue Alert</span>
    <h3 style="margin:14px 0 4px;font-size:24px">Agle 4 ghante me expire hone wala khana nahi hai</h3>
    <p style="margin:0;color:#6b7280">Jab koi khana 4 ghante ke andar expire hone lagega, wo yaha dikhega 🍛</p></div>`;
    return;
  }
  if (rescueIdx > 9000) rescueIdx = list.length - 1;
  if (rescueIdx >= list.length) rescueIdx = 0;
  const { item, index, t } = list[rescueIdx];
  const diff = t - Date.now();
  const h = Math.floor(diff / 3600000), m = Math.floor(diff % 3600000 / 60000);
  const urgent = diff < 3600000;
  const pct = Math.max(6, Math.min(100, diff / (6 * 3600000) * 100));
  const dots = list.map((_, i) => `<span style="width:${i === rescueIdx ? 18 : 7}px;height:7px;border-radius:999px;background:${i === rescueIdx ? "#ea580c" : "#fed7aa"};display:inline-block;transition:all .3s"></span>`).join(" ");
  box.innerHTML = `
    <div style="animation:rescueFade .45s ease">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <span style="background:#ffedd5;color:#c2410c;font-weight:800;font-size:13px;padding:6px 12px;border-radius:999px">🔴 Live Rescue Alert</span>
        <span style="background:${urgent ? "#fee2e2" : "#dcfce7"};color:${urgent ? "#b91c1c" : "#15803d"};font-weight:800;font-size:13px;padding:6px 12px;border-radius:999px">⏳ Expires in ${h > 0 ? h + "h " : ""}${m}m</span>
      </div>
      <h3 style="margin:14px 0 4px;font-size:26px;line-height:1.15">${escapeHtml(item.food)}</h3>
      <p style="margin:0 0 14px;color:#6b7280">📍 ${escapeHtml(item.place)} • Serves ${escapeHtml(String(item.people))} guests</p>
      <div style="background:#fff;border:1px solid #f3e8d8;border-radius:14px;padding:12px 14px">
        <div style="display:flex;justify-content:space-between;font-weight:700;font-size:14px"><span>${urgent ? "🚨 Jaldi karo, time kam hai!" : "🟢 Available hai, claim kar sakte ho"}</span><span style="color:#15803d">${rescueIdx + 1} / ${list.length}</span></div>
        <div style="height:9px;background:#fef3c7;border-radius:999px;margin-top:9px;overflow:hidden"><div style="height:100%;width:${pct}%;border-radius:999px;background:linear-gradient(90deg,#ea580c,#16a34a);transition:width .5s"></div></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px">
        <div style="display:flex;align-items:center;gap:8px">
          <button onclick="rescueNav(-1)" title="Pichla khana" style="width:38px;height:38px;border-radius:50%;border:1.5px solid #fed7aa;background:#fff;color:#ea580c;font-size:20px;font-weight:900;cursor:pointer;line-height:1">‹</button>
          <div style="display:flex;gap:5px;max-width:150px;overflow:hidden">${dots}</div>
          <button onclick="rescueNav(1)" title="Agla khana" style="width:38px;height:38px;border-radius:50%;border:1.5px solid #fed7aa;background:#fff;color:#ea580c;font-size:20px;font-weight:900;cursor:pointer;line-height:1">›</button>
        </div>
        <button onclick="claim(${index})" style="background:#ea580c;color:#fff;border:0;font-weight:800;padding:11px 20px;border-radius:999px;cursor:pointer;font-size:15px">Claim Karo →</button>
      </div>
    </div>
    <style>@keyframes rescueFade{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}</style>`;
}
setInterval(() => { if (Date.now() < rescuePauseUntil) return; rescueIdx++; updateRescueBox(); }, 4000);


function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(message, type = "success") {
  const toast = document.getElementById("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.className = `toast show ${type}`;

  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3400);
}

function updateStats() {
  const availableCount = foods.filter((item) => !item.claimed).length;
  const mealsEl = document.getElementById("statMeals");
  const donorsEl = document.getElementById("statDonors");
  const ngosEl = document.getElementById("statNgos");
  const badgeEl = document.getElementById("availableBadgeCount");

  if (mealsEl) {
    mealsEl.textContent = (BASE_MEALS_SAVED + sessionMealsClaimed).toLocaleString("en-IN");
  }
  if (donorsEl) {
    donorsEl.textContent = (BASE_DONORS + sessionDonorsAdded).toLocaleString("en-IN");
  }
  if (ngosEl) {
    ngosEl.textContent = (BASE_NGOS + sessionNgosClaimed).toLocaleString("en-IN");
  }
  if (badgeEl) {
    badgeEl.textContent = availableCount;
  }
}

function setActiveTab(mode) {
  const tabDonate = document.getElementById("tabDonate");
  const tabList = document.getElementById("tabList");

  if (tabDonate && tabList) {
    const isDonate = mode === "donate";
    tabDonate.classList.toggle("active", isDonate);
    tabDonate.setAttribute("aria-selected", String(isDonate));
    tabList.classList.toggle("active", !isDonate);
    tabList.setAttribute("aria-selected", String(!isDonate));
  }
}

function scrollToWorkspace() {
  const workspace = document.getElementById("workspace");
  if (workspace) {
    workspace.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function showDonate() {
  document.getElementById("donate").style.display = "block";
  document.getElementById("list").style.display = "none";
  setActiveTab("donate");
  scrollToWorkspace();

  const foodInput = document.getElementById("food");
  if (foodInput) {
    setTimeout(() => foodInput.focus(), 250);
  }
}

function showList(shouldScroll = true) {
  loadFoods();
  document.getElementById("list").style.display = "block";
  document.getElementById("donate").style.display = "none";
  setActiveTab("list");
  renderList();

  if (shouldScroll) {
    scrollToWorkspace();
  }
}

function setExpiry(value) {
  const expiryInput = document.getElementById("expiry");
  if (expiryInput) {
    expiryInput.value = value;
    expiryInput.focus();
  }
}

function setFilter(filter) {
  activeFilter = filter;
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === filter);
  });
  renderList();
}

async function addFood() {
  const foodEl = document.getElementById("food");
  const peopleEl = document.getElementById("people");
  const placeEl = document.getElementById("place");
  const phoneEl = document.getElementById("phone");
  const expiryEl = document.getElementById("expiry");

  const food = foodEl ? foodEl.value.trim() : "";
  const people = peopleEl ? Number(peopleEl.value) : 0;
  const place = placeEl ? placeEl.value.trim() : "";
  const phone = phoneEl ? phoneEl.value.trim() : "";
  const expiry = expiryEl ? expiryEl.value.trim() : "";

  if (phone.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "").length !== 10) {
    showToast("Sahi 10 number wala phone number daalo.", "error");
    return;
  }
  if (!food || !people || people <= 0 || !place || !phone || !expiry) {
    showToast("Please fill in food name, people count, venue, phone, and expiry time.", "error");
    return;
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/donations`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ food_item: food, quantity: String(people), address: place, phone: phone, pickup_time: expiry, status: "Available" })
    });
    if (!res.ok) throw new Error("insert failed");
    const rows = await res.json();
    foods.unshift({ id: rows[0].id, food, people, place, phone, expiry, claimed: false, created_at: rows[0].created_at });
  } catch (err) {
    showToast("Donation save nahi hua, internet check karke dobara try karo.", "error");
    return;
  }
  sessionDonorsAdded += 1;
  updateStats();

  if (foodEl) foodEl.value = "";
  if (peopleEl) peopleEl.value = "";
  if (placeEl) placeEl.value = "";
  if (phoneEl) phoneEl.value = "";
  if (expiryEl) expiryEl.value = "";

  activeFilter = "all";
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === "all");
  });

  showToast("Food donation posted! Verified NGOs can now claim it.", "success");
  showList(true);
}

function renderList() {
  const listContainer = document.getElementById("foodList");
  if (!listContainer) return;

  const filtered = foods
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => {
      if (searchText && !(item.place + " " + item.food).toLowerCase().includes(searchText)) return false;
      if (activeFilter === "available") return !item.claimed;
      if (activeFilter === "claimed") return item.claimed;
      return true;
    });

  if (filtered.length === 0) {
    listContainer.innerHTML = `
      <div class="empty-state">
        <h3>No food listings in this view</h3>
        <p>Switch filters or post a new wedding food donation to see cards here.</p>
      </div>
    `;
    updateStats();
    return;
  }

  let html = "";
  filtered.forEach(({ item, index }) => {
    const safeFood = escapeHtml(item.food);
    const safePeople = escapeHtml(item.people);
    const safePlace = escapeHtml(item.place);
    const safePhone = escapeHtml(item.phone || "Not provided");
    const safeExpiry = escapeHtml(item.expiry || "Within 3 Hours");
    const cleanTel = item.phone ? item.phone.replace(/[^+\d]/g, "") : "";
    const telHref = cleanTel ? `tel:${cleanTel}` : "#";
    const rawDigits = item.phone ? item.phone.replace(/\D/g, "") : "";
    const waDigits = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
    const waText = encodeURIComponent(
      `Namaste! Regarding your Shaadi Se Seva donation: ${item.food} (for ${item.people} people) at ${item.place}.`
    );
    const waHref = waDigits ? `https://wa.me/${waDigits}?text=${waText}` : "#";

    html += `
      <article class="card ${item.claimed ? "is-claimed" : ""}">
        <div>
          <div class="card-top">
            <span class="status-badge ${item.claimed ? "claimed" : "available"}">
              ${item.claimed ? "Claimed" : "Available"}
            </span>
            <span class="serves-pill">Serves ${safePeople}</span>
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:8px">
            <span data-expiry-badge="${safeExpiry}" data-created="${escapeHtml(item.created_at || "")}" style="background:#ea580c;color:#fff;font-size:12px;font-weight:800;padding:5px 10px;border-radius:999px">${escapeHtml(badgeTextFor(item))}</span>
          </div>

          <h3 class="card-title">${safeFood}</h3>

          <div class="card-details">
            <div class="detail-row">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                <circle cx="12" cy="10" r="3"/>
              </svg>
              <span>${safePlace}</span>
            </div>

            <div class="detail-row">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
              </svg>
              ${item.phone ? `<a href="${telHref}">${safePhone}</a>` : `<span>${safePhone}</span>`}
            </div>

            <div class="detail-row expiry">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
              <span>Best before: <strong>${safeExpiry}</strong></span>
            </div>

            <div class="detail-row">
              <span>🕐 ${escapeHtml(formatPosted(item.created_at))}</span>
            </div>
          </div>
        </div>

        <div class="card-actions">
          ${
            cleanTel
              ? `<div class="card-contact-actions">
                  <a class="contact-btn call-btn" href="${telHref}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                    </svg>
                    <span>Call</span>
                  </a>
                  <a class="contact-btn whatsapp-btn" href="${waHref}" target="_blank" rel="noopener noreferrer">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                    </svg>
                    <span>WhatsApp</span>
                  </a>
                  <a class="contact-btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.place)}" target="_blank" rel="noopener noreferrer">
                    <span>🗺️ Directions</span>
                  </a>
                </div>`
              : ""
          }
          ${
            item.claimed
              ? `<button type="button" class="claim-btn claimed" disabled>
                  <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                  <span>Claimed</span>
                </button>`
              : `<button type="button" class="claim-btn" onclick="claim(${index})">
                  <span>Claim</span>
                </button>`
          }
        </div>
      </article>
    `;
  });

  listContainer.innerHTML = html;
  updateStats();
}

async function claim(index) {
  if (!foods[index] || foods[index].claimed) return;

  // Claim karne se pehle database me fresh status check karo
  if (foods[index].id) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/donations?id=eq.${foods[index].id}&select=status`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
      });
      const rows = await res.json();
      if (rows[0] && rows[0].status === "Claimed") {
        showToast("Ye food already claimed hai! Kisi aur NGO ne le liya.", "error");
        await loadFoods();
        return;
      }
    } catch (err) {}
  }

  if (foods[index].id) {
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/donations?id=eq.${foods[index].id}`, {
        method: "PATCH",
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Claimed" })
      });
    } catch (err) {}
  }
  foods[index].claimed = true;
  sessionNgosClaimed += 1;
  sessionMealsClaimed += Number(foods[index].people) || 0;

  updateStats();
  renderList();
  showToast(`Claimed "${foods[index].food}" for ${foods[index].people} people! Please coordinate pickup.`, "success");
}

document.addEventListener("DOMContentLoaded", () => {
  const fg = document.querySelector(".filter-group");
  if (fg) {
    const inp = document.createElement("input");
    inp.type = "search"; inp.placeholder = "🔍 City ya khana search karo, jaise Nashik";
    inp.style.cssText = "width:100%;padding:12px 16px;margin:14px 0;border:1.5px solid #fed7aa;border-radius:999px;font-size:15px;outline:none;background:#fff";
    inp.addEventListener("input", () => { searchText = inp.value.trim().toLowerCase(); renderList(); });
    fg.parentElement.insertBefore(inp, fg);
  }
  loadFoods();
  updateStats();
  showList(false);
  setInterval(loadFoods, 10000);
});
