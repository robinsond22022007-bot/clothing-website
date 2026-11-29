let products = [];
let cart = JSON.parse(localStorage.getItem("cart") || "[]");

const grid = document.querySelector("#productGrid");
const filter = document.querySelector("#categoryFilter");
const cartPanel = document.querySelector("#cartPanel");
const overlay = document.querySelector("#overlay");
const cartItems = document.querySelector("#cartItems");
const cartTotal = document.querySelector("#cartTotal");
const cartCount = document.querySelector("#cartCount");

const money = n => new Intl.NumberFormat("en-IN").format(n);

async function loadProducts() {
  const res = await fetch("/api/products");
  products = await res.json();

  const cats = [...new Set(products.map(p => p.category))];
  cats.forEach(c => filter.insertAdjacentHTML("beforeend", `<option>${escapeHtml(c)}</option>`));
  renderProducts();
  renderCart();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
  }[c]));
}

function renderProducts() {
  const selected = filter.value;
  const list = selected === "All" ? products : products.filter(p => p.category === selected);

  grid.innerHTML = list.length ? list.map(p => `
    <article class="card">
      ${p.image ? `<img src="${p.image}" alt="${escapeHtml(p.name)}">` : `<div class="no-image">No image</div>`}
      <div class="info">
        <small>${escapeHtml(p.category)}</small>
        <h3>${escapeHtml(p.name)}</h3>
        <p>${escapeHtml(p.description || "")}</p>
        <b>₹${money(p.price)}</b>
        <button class="add" data-id="${p.id}">Add to Cart</button>
      </div>
    </article>
  `).join("") : "<p>No products added yet.</p>";
}

function renderCart() {
  const details = cart.map(x => {
    const p = products.find(p => p.id === x.id);
    return p ? {...p, quantity:x.quantity} : null;
  }).filter(Boolean);

  cartItems.innerHTML = details.length ? details.map(p => `
    <div class="cart-row">
      <div><b>${escapeHtml(p.name)}</b><br>₹${money(p.price)} × ${p.quantity}</div>
      <div><button onclick="changeQty('${p.id}',-1)">−</button>
           <button onclick="changeQty('${p.id}',1)">+</button></div>
    </div>`).join("") : "<p>Your cart is empty.</p>";

  const total = details.reduce((s,p) => s + p.price*p.quantity, 0);
  const count = details.reduce((s,p) => s+p.quantity, 0);
  cartTotal.textContent = money(total);
  cartCount.textContent = count;
  localStorage.setItem("cart", JSON.stringify(cart));
}

function add(id) {
  const found = cart.find(x => x.id === id);
  if (found) found.quantity++;
  else cart.push({id, quantity:1});
  renderCart();
  openCart();
}

window.changeQty = (id, amount) => {
  const item = cart.find(x => x.id === id);
  if (!item) return;
  item.quantity += amount;
  if (item.quantity <= 0) cart = cart.filter(x => x.id !== id);
  renderCart();
};

function openCart(){ cartPanel.classList.add("open"); overlay.classList.add("show"); }
function closeCart(){ cartPanel.classList.remove("open"); overlay.classList.remove("show"); }

grid.addEventListener("click", e => {
  const b = e.target.closest("[data-id]");
  if (b) add(b.dataset.id);
});
filter.addEventListener("change", renderProducts);
document.querySelector("#cartButton").onclick = openCart;
document.querySelector("#closeCart").onclick = closeCart;
overlay.onclick = closeCart;

document.querySelector("#checkout").onclick = async () => {
  const details = cart.map(x => {
    const p = products.find(p => p.id === x.id);
    return p ? {...p, quantity:x.quantity} : null;
  }).filter(Boolean);

  if (!details.length) return alert("Your cart is empty.");

  const total = details.reduce((s,p) => s+p.price*p.quantity, 0);
  const name = prompt("Customer name:");
  if (!name) return;
  const phone = prompt("Phone number:");
  if (!phone) return;
  const address = prompt("Delivery address:");
  if (!address) return;

  const orderRes = await fetch("/api/create-order", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({amount:total*100})
  });
  const order = await orderRes.json();
  if (!orderRes.ok) return alert(order.error || "Payment setup failed.");

  const options = {
    key: "REPLACE_WITH_YOUR_RAZORPAY_KEY_ID",
    amount: order.amount,
    currency: order.currency,
    name: "YOUR STORE",
    description: "Clothing order",
    order_id: order.id,
    prefill: {name, contact:phone},
    handler: async response => {
      const verify = await fetch("/api/verify-payment", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          ...response,
          amount: total,
          customer:{name, phone, address},
          items: details
        })
      });
      const result = await verify.json();
      if (result.success) {
        alert("Payment successful. Your order has been placed!");
        cart = [];
        renderCart();
        closeCart();
      } else alert(result.error || "Payment verification failed.");
    }
  };
  new Razorpay(options).open();
};

loadProducts();