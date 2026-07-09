const API = 'http://localhost:5000/api';
const socket = io('http://localhost:5000');

// ==================== GLOBAL STATE ====================
let token = localStorage.getItem('token') || null;
let currentUser = null;

// ==================== UI HELPERS ====================
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.getElementById(name + '-section').classList.add('active');
  document.querySelectorAll('.nav-btn[data-section]').forEach(b => b.classList.remove('active'));
  const activeBtn = document.querySelector(`.nav-btn[data-section="${name}"]`);
  if (activeBtn) activeBtn.classList.add('active');
}

function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = 'toast' + (isError ? ' error' : '');
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 3000);
}

function updateAuthUI() {
  const authBtn = document.getElementById('auth-btn');
  const logoutBtn = document.getElementById('logout-btn');
  const myTicketsBtn = document.getElementById('my-tickets-btn');
  const createEventBtn = document.getElementById('create-event-btn');
  
  if (token) {
    authBtn.style.display = 'none';
    logoutBtn.style.display = 'inline-block';
    myTicketsBtn.style.display = 'inline-block';
    createEventBtn.style.display = 'inline-block';
  } else {
    authBtn.style.display = 'inline-block';
    logoutBtn.style.display = 'none';
    myTicketsBtn.style.display = 'none';
    createEventBtn.style.display = 'none';
  }
}

// ==================== AUTH ====================
document.getElementById('auth-btn').addEventListener('click', () => {
  showSection('auth');
  document.getElementById('auth-title').textContent = 'Login';
  document.getElementById('name-group').style.display = 'none';
  document.getElementById('switch-to-register').style.display = 'block';
  document.getElementById('switch-to-login').style.display = 'none';
});

document.getElementById('switch-to-register').addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('auth-title').textContent = 'Register';
  document.getElementById('name-group').style.display = 'block';
  document.getElementById('switch-to-register').style.display = 'none';
  document.getElementById('switch-to-login').style.display = 'block';
});

document.getElementById('switch-to-login-link').addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('auth-title').textContent = 'Login';
  document.getElementById('name-group').style.display = 'none';
  document.getElementById('switch-to-register').style.display = 'block';
  document.getElementById('switch-to-login').style.display = 'none';
});

document.getElementById('auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const isRegister = document.getElementById('auth-title').textContent === 'Register';
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const name = document.getElementById('name').value;
  
  const url = isRegister ? `${API}/auth/register` : `${API}/auth/login`;
  const body = isRegister ? { name, email, password } : { email, password };
  
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    
    if (res.ok) {
      token = data.token;
      localStorage.setItem('token', token);
      updateAuthUI();
      showToast(isRegister ? 'Registered successfully!' : 'Logged in!');
      showSection('events');
      fetchEvents();
    } else {
      document.getElementById('auth-message').textContent = data.message;
      document.getElementById('auth-message').className = 'form-message error';
    }
  } catch (err) {
    showToast('Network error', true);
  }
});

document.getElementById('logout-btn').addEventListener('click', () => {
  token = null;
  localStorage.removeItem('token');
  updateAuthUI();
  showSection('events');
  showToast('Logged out');
  fetchEvents();
});

// ==================== EVENTS ====================
async function fetchEvents(query = '') {
  try {
    const res = await fetch(`${API}/events`);
    let events = await res.json();
    if (query) {
      events = events.filter(e => e.title.toLowerCase().includes(query.toLowerCase()) || e.venue.toLowerCase().includes(query.toLowerCase()));
    }
    renderEvents(events);
  } catch (err) {
    showToast('Error loading events', true);
  }
}

function renderEvents(events) {
  const grid = document.getElementById('event-grid');
  if (events.length === 0) {
    grid.innerHTML = '<p style="text-align:center; color: var(--text-secondary);">No events yet. Create one!</p>';
    return;
  }
  grid.innerHTML = events.map(ev => {
    const soldOut = ev.availableTickets === 0;
    return `
      <div class="event-card">
        <h3 class="event-title">${ev.title}</h3>
        <div class="event-meta">
          <span>📅 ${new Date(ev.date).toLocaleDateString()}</span>
          <span>📍 ${ev.venue}</span>
        </div>
        <div class="ticket-info">
          <span class="${soldOut ? 'ticket-soldout' : 'ticket-available'}">
            ${soldOut ? 'Sold Out' : ev.availableTickets + ' left'}
          </span>
          <span class="event-price">$${ev.price.toFixed(2)}</span>
        </div>
        <button class="btn btn-primary" ${soldOut ? 'disabled' : ''} onclick="purchaseTicket('${ev._id}')">
          ${soldOut ? 'Unavailable' : 'Buy Ticket'}
        </button>
      </div>
    `;
  }).join('');
}

// Search
document.getElementById('search').addEventListener('input', (e) => fetchEvents(e.target.value));

// ==================== TICKET PURCHASE ====================
async function purchaseTicket(eventId) {
  if (!token) {
    showToast('Please login to purchase tickets', true);
    showSection('auth');
    return;
  }
  const quantity = prompt('How many tickets?', '1');
  if (!quantity || isNaN(quantity) || quantity < 1) return;
  
  try {
    const res = await fetch(`${API}/tickets/purchase`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ eventId, quantity: parseInt(quantity) })
    });
    const data = await res.json();
    if (res.ok) {
      showToast('Tickets purchased! 🎉');
      fetchEvents(); // refresh list
    } else {
      showToast(data.message || 'Purchase failed', true);
    }
  } catch (err) {
    showToast('Network error', true);
  }
}

// ==================== CREATE EVENT ====================
document.getElementById('create-event-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!token) {
    showToast('Please login first', true);
    return;
  }
  const title = document.getElementById('event-title').value;
  const date = document.getElementById('event-date').value;
  const venue = document.getElementById('event-venue').value;
  const totalTickets = document.getElementById('event-total-tickets').value;
  const price = document.getElementById('event-price').value;
  
  try {
    const res = await fetch(`${API}/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ title, date, venue, totalTickets, price })
    });
    const data = await res.json();
    if (res.ok) {
      showToast('Event created!');
      e.target.reset();
      showSection('events');
      fetchEvents();
    } else {
      document.getElementById('create-message').textContent = data.message || 'Error';
      document.getElementById('create-message').className = 'form-message error';
    }
  } catch (err) {
    showToast('Network error', true);
  }
});

// ==================== MY TICKETS ====================
async function fetchMyTickets() {
  if (!token) return;
  try {
    const res = await fetch(`${API}/tickets/my`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const tickets = await res.json();
    renderMyTickets(tickets);
  } catch (err) {
    console.error(err);
  }
}

function renderMyTickets(tickets) {
  const container = document.getElementById('my-tickets-list');
  if (!tickets.length) {
    container.innerHTML = '<p>No tickets purchased yet.</p>';
    return;
  }
  container.innerHTML = tickets.map(t => `
    <div class="ticket-card">
      <h3>${t.event?.title || 'Unknown Event'}</h3>
      <p>Quantity: ${t.quantity}</p>
      <p>Date: ${new Date(t.purchaseDate).toLocaleString()}</p>
    </div>
  `).join('');
}

// ==================== SOCKET.IO REAL‑TIME ====================
socket.on('ticketsUpdated', (data) => {
  // Update the specific event card's available tickets without full refresh
  const cards = document.querySelectorAll('.event-card');
  cards.forEach(card => {
    // We need a way to identify the card; we can store the event ID as data attribute
    // For simplicity, we'll just refresh the whole event list.
    fetchEvents();
  });
});

// ==================== NAVIGATION ====================
document.querySelectorAll('.nav-btn[data-section]').forEach(btn => {
  btn.addEventListener('click', () => {
    const section = btn.dataset.section;
    if (section === 'my-tickets' && !token) {
      showToast('Please login first', true);
      return;
    }
    if (section === 'create-event' && !token) {
      showToast('Please login first', true);
      return;
    }
    showSection(section);
    if (section === 'events') fetchEvents();
    if (section === 'my-tickets') fetchMyTickets();
  });
});

// ==================== INIT ====================
updateAuthUI();
fetchEvents();