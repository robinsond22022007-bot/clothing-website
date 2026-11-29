let password = sessionStorage.getItem("adminPassword") || "";

const $ = s => document.querySelector(s);

function headers() {
  return {"x-admin-password": password};
}

async function api(url, options={}) {
  options.headers = {...(options.headers||{}), ...headers()};
  const res = await fetch(url, options);
  if (res.status === 401) {
    sessionStorage.removeItem("adminPassword");
    location.reload();
  }
  return res;
}

async function login() {
  password = $("#password").value;
  const res = await fetch("/api/admin/products", {headers:headers()});
  if (!res.ok) {
    $("#loginMsg").textContent = "Wrong password.";
    return;
  }
  sessionStorage.setItem("adminPassword", password);
  showPanel();
}

function showPanel() {
  $("#login").classList.add("hidden");
  $("#panel").classList.remove("hidden");
  loadProducts();
  loadOrders();
}

async function loadProducts() {
  const res = await api("/api/admin/products");
  const list = await res.json();

  $("#products").innerHTML = list.length ? list.map(p => `
    <div class="product">
      ${p.image ? `<img src="${p.image}">` : "<div>📷</div>"}
      <div><b>${esc(p.name)}</b><br>₹${p.price}<br><span class="muted">${esc(p.category)}</span></div>
      <button class="danger" onclick="deleteProduct('${p.id}')">Delete</button>
    </div>
  `).join("") : "<p>No products yet.</p>";
}

async function loadOrders() {
  const res = await api("/api/admin/orders");
  const list = await res.json();

  $("#orders").innerHTML = list.length ? list.map(o => `
    <div class="order">
      <b>${esc(o.customer?.name || "Customer")} — ₹${o.amount}</b>
      <p>${esc(o.customer?.phone || "")}</p>
      <p>${esc(o.customer?.address || "")}</p>
      <p class="muted">${new Date(o.createdAt).toLocaleString()} · ${esc(o.status)}</p>
      <p>${(o.items||[]).map(i => `${esc(i.name)} × ${i.quantity}`).join(", ")}</p>
    </div>
  `).join("") : "<p>No orders yet.</p>";
}

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
}

window.deleteProduct = async id => {
  if (!confirm("Delete this product?")) return;
  await api("/api/admin/products/"+id, {method:"DELETE"});
  loadProducts();
};

$("#loginBtn").onclick = login;
$("#logout").onclick = () => {
  sessionStorage.removeItem("adminPassword");
  location.reload();
};

$("#productForm").onsubmit = async e => {
  e.preventDefault();
  const form = new FormData(e.target);
  const res = await api("/api/admin/products", {method:"POST", body:form});
  const data = await res.json();

  if (!res.ok) {
    $("#productMsg").textContent = data.error || "Could not add product.";
    return;
  }

  $("#productMsg").textContent = "Product added successfully.";
  e.target.reset();
  loadProducts();
};

if (password) showPanel();