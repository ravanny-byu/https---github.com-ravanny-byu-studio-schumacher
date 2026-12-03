document.addEventListener("DOMContentLoaded", () => {
  const STORAGE_KEY = "studio_schumacher_bookings_v1";

  let config = {
    nome: "Studio Schumacher",
    whatsapp: "5511999999999",
    pinAdmin: "1234",
    horarioAbertura: 9,
    horarioFechamento: 19
  };

  let services = [];
  let bookings = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

  // 1. Renderiza o monograma serifado SS em todos os pontos marcados
  function renderAllSSMonograms() {
    const slots = document.querySelectorAll(".ss-logo-slot");
    slots.forEach((slot, index) => {
      const size = Number(slot.dataset.size) || 48;
      const gradId1 = `ssGoldPrimary_${index}`;
      const gradId2 = `ssGoldSecondary_${index}`;

      slot.style.width = `${size}px`;
      slot.style.height = `${size}px`;
      slot.style.display = "inline-flex";
      slot.style.alignItems = "center";
      slot.style.justifyContent = "center";

      slot.innerHTML = `
        <svg viewBox="0 0 120 120" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Monograma SS">
          <defs>
            <linearGradient id="${gradId1}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#F3DCAA"/>
              <stop offset="45%" stop-color="#C5A46D"/>
              <stop offset="100%" stop-color="#7A5B28"/>
            </linearGradient>
            <linearGradient id="${gradId2}" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#E6C78B"/>
              <stop offset="55%" stop-color="#B38B45"/>
              <stop offset="100%" stop-color="#6A4D1E"/>
            </linearGradient>
          </defs>
          <text x="51" y="79"
                text-anchor="middle"
                font-family="'Cinzel', 'Cormorant Garamond', Georgia, serif"
                font-size="78"
                font-weight="700"
                fill="url(#${gradId2})"
                stroke="#181410"
                stroke-width="2"
                paint-order="stroke">S</text>
          <text x="69" y="95"
                text-anchor="middle"
                font-family="'Cinzel', 'Cormorant Garamond', Georgia, serif"
                font-size="78"
                font-weight="700"
                fill="url(#${gradId1})"
                stroke="#181410"
                stroke-width="3.5"
                paint-order="stroke">S</text>
        </svg>
      `;
    });
  }

  // 2. Carrega dados do arquivo servicos.json
  async function loadServicesData() {
    try {
      const response = await fetch("servicos.json");
      if (!response.ok) throw new Error("Falha ao carregar servicos.json");
      const data = await response.json();
      if (data.barbearia) config = { ...config, ...data.barbearia };
      services = data.servicos || [];
    } catch (error) {
      console.warn("Usando catálogo padrão (inicie via servidor local para ler servicos.json):", error);
      services = [
        { id: "corte", nome: "Corte Masculino", descricao: "Corte na tesoura ou máquina com acabamento navalhado e finalização.", duracao: "45 min", preco: 45 },
        { id: "barba", nome: "Barba Terapia", descricao: "Alinhamento com toalha quente, óleos essenciais e navalha.", duracao: "30 min", preco: 35 },
        { id: "combo", nome: "Combo Studio SS", descricao: "Corte masculino completo + barba terapia com toalha quente.", duracao: "1h 15min", preco: 70 },
        { id: "acabamento", nome: "Acabamento & Sobrancelha", descricao: "Pezinho na navalha e alinhamento natural das sobrancelhas.", duracao: "20 min", preco: 25 }
      ];
    }
    renderServices();
    populateServiceSelect();
  }

  function renderServices() {
    const grid = document.getElementById("services-grid");
    grid.innerHTML = services.map(s => `
      <article class="service-card">
        <div>
          <h3>${s.nome}</h3>
          <p>${s.descricao}</p>
        </div>
        <div>
          <div class="service-meta">
            <span class="service-duration">${s.duracao}</span>
            <span class="service-price">R$ ${Number(s.preco).toFixed(2).replace(".", ",")}</span>
          </div>
          <button type="button" class="btn-outline-gold btn-full" data-select-service="${s.id}">
            Selecionar
          </button>
        </div>
      </article>
    `).join("");

    grid.querySelectorAll("[data-select-service]").forEach(btn => {
      btn.addEventListener("click", () => {
        const select = document.getElementById("service-select");
        select.value = btn.dataset.selectService;
        document.getElementById("agendar").scrollIntoView({ behavior: "smooth" });
      });
    });
  }

  function populateServiceSelect() {
    const select = document.getElementById("service-select");
    select.innerHTML = services.map(s =>
      `<option value="${s.id}">${s.nome} — R$ ${Number(s.preco).toFixed(2).replace(".", ",")} (${s.duracao})</option>`
    ).join("");
  }

  // 3. Datas e Horários
  function getTodayISO() {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now - offset).toISOString().split("T")[0];
  }

  function getNextValidDateISO() {
    const date = new Date();
    if (date.getDay() === 0) date.setDate(date.getDate() + 1);
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date - offset).toISOString().split("T")[0];
  }

  function isSunday(dateStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d).getDay() === 0;
  }

  function generateDailySlots() {
    const list = [];
    for (let h = config.horarioAbertura; h <= config.horarioFechamento; h++) {
      list.push(`${String(h).padStart(2, "0")}:00`);
    }
    return list;
  }

  function renderSlots() {
    const dateInput = document.getElementById("date-input");
    const slotsGrid = document.getElementById("slots-grid");
    const hiddenTime = document.getElementById("selected-time");
    const dateHint = document.getElementById("date-hint");

    hiddenTime.value = "";
    const chosenDate = dateInput.value;

    if (!chosenDate) {
      slotsGrid.innerHTML = "";
      return;
    }

    if (isSunday(chosenDate)) {
      dateHint.textContent = "Fechado aos domingos. Escolha de segunda a sábado.";
      dateHint.style.color = "#FF8A80";
      slotsGrid.innerHTML = "";
      return;
    }

    dateHint.textContent = "Atendimento de segunda a sábado.";
    dateHint.style.color = "";

    const today = getTodayISO();
    const nowHour = new Date().getHours();
    const occupied = bookings
      .filter(b => b.date === chosenDate && b.status !== "cancelado")
      .map(b => b.time);

    const allSlots = generateDailySlots();
    slotsGrid.innerHTML = allSlots.map(time => {
      const slotHour = Number(time.split(":")[0]);
      const isPast = chosenDate === today && slotHour <= nowHour;
      const isTaken = occupied.includes(time);
      const disabled = isPast || isTaken ? "disabled" : "";
      return `<button type="button" class="slot-btn" data-time="${time}" ${disabled}>${time}</button>`;
    }).join("");

    slotsGrid.querySelectorAll(".slot-btn:not(:disabled)").forEach(btn => {
      btn.addEventListener("click", () => {
        slotsGrid.querySelectorAll(".slot-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        hiddenTime.value = btn.dataset.time;
      });
    });
  }

  // 4. Máscara de Telefone e Submissão do Agendamento
  const phoneInput = document.getElementById("client-phone");
  phoneInput.addEventListener("input", e => {
    let v = e.target.value.replace(/\D/g, "").slice(0, 11);
    if (v.length > 6) {
      v = `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
    } else if (v.length > 2) {
      v = `(${v.slice(0, 2)}) ${v.slice(2)}`;
    } else if (v.length > 0) {
      v = `(${v}`;
    }
    e.target.value = v;
  });

  const bookingForm = document.getElementById("booking-form");
  bookingForm.addEventListener("submit", e => {
    e.preventDefault();
    const errorEl = document.getElementById("form-error");
    errorEl.textContent = "";

    const serviceId = document.getElementById("service-select").value;
    const date = document.getElementById("date-input").value;
    const time = document.getElementById("selected-time").value;
    const clientName = document.getElementById("client-name").value.trim();
    const clientPhone = phoneInput.value.trim();

    if (!date || isSunday(date)) {
      errorEl.textContent = "Selecione uma data válida (segunda a sábado).";
      return;
    }
    if (!time) {
      errorEl.textContent = "Selecione um horário disponível.";
      return;
    }
    if (clientName.length < 3) {
      errorEl.textContent = "Informe seu nome completo.";
      return;
    }
    if (clientPhone.replace(/\D/g, "").length < 10) {
      errorEl.textContent = "Informe um número de WhatsApp válido com DDD.";
      return;
    }

    const service = services.find(s => s.id === serviceId);
    const newBooking = {
      id: Date.now().toString(),
      serviceId: service.id,
      serviceName: service.nome,
      price: Number(service.preco),
      date,
      time,
      clientName,
      clientPhone,
      status: "confirmado",
      isBlocked: false
    };

    bookings.push(newBooking);
    saveBookings();
    renderSlots();
    renderAdminPanel();
    showReceipt(newBooking);

    bookingForm.reset();
    document.getElementById("date-input").value = date;
    renderSlots();
  });

  function saveBookings() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  }

  function formatDateBR(isoDate) {
    const [y, m, d] = isoDate.split("-");
    return `${d}/${m}/${y}`;
  }

  function showReceipt(booking) {
    const details = document.getElementById("receipt-details");
    const priceFormatted = `R$ ${booking.price.toFixed(2).replace(".", ",")}`;
    details.innerHTML = `
      <p><strong>Cliente:</strong> ${booking.clientName}</p>
      <p><strong>Serviço:</strong> ${booking.serviceName}</p>
      <p><strong>Data:</strong> ${formatDateBR(booking.date)} às ${booking.time}</p>
      <p><strong>Valor:</strong> ${priceFormatted}</p>
    `;

    const msg = encodeURIComponent(
      `Olá, ${config.nome}! Acabei de agendar:\n` +
      `• *Cliente:* ${booking.clientName}\n` +
      `• *Serviço:* ${booking.serviceName} (${priceFormatted})\n` +
      `• *Data:* ${formatDateBR(booking.date)} às ${booking.time}`
    );
    document.getElementById("btn-whatsapp-share").href = `https://wa.me/${config.whatsapp}?text=${msg}`;
    document.getElementById("receipt-modal").classList.remove("hidden");
  }

  document.getElementById("btn-close-receipt").addEventListener("click", () => {
    document.getElementById("receipt-modal").classList.add("hidden");
  });

  // 5. Área Restrita do Barbeiro (Oculta da interface pública)
  const pinModal = document.getElementById("pin-modal");
  const pinInput = document.getElementById("pin-input");
  const pinError = document.getElementById("pin-error");
  const adminPanel = document.getElementById("admin-panel");

  function openBarberPinModal() {
    pinError.textContent = "";
    pinInput.value = "";
    pinModal.classList.remove("hidden");
    pinInput.focus();
  }

  function validateBarberPin() {
    if (pinInput.value === String(config.pinAdmin)) {
      pinModal.classList.add("hidden");
      adminPanel.classList.remove("hidden");
      renderAdminPanel();
      adminPanel.scrollIntoView({ behavior: "smooth" });
    } else {
      pinError.textContent = "PIN incorreto. Tente novamente.";
    }
  }

  // Gatilho 1: Link secreto ?admin=1
  if (new URLSearchParams(window.location.search).get("admin") === "1") {
    openBarberPinModal();
  }

  // Gatilho 2: 5 cliques rápidos no logo SS do cabeçalho
  let logoClicks = 0;
  let clickTimer = null;
  const brandLogo = document.querySelector(".brand");
  if (brandLogo) {
    brandLogo.addEventListener("click", (e) => {
      logoClicks++;
      clearTimeout(clickTimer);
      if (logoClicks >= 5) {
        e.preventDefault();
        logoClicks = 0;
        openBarberPinModal();
      } else {
        clickTimer = setTimeout(() => { logoClicks = 0; }, 1500);
      }
    });
  }

  document.getElementById("btn-cancel-pin").addEventListener("click", () => {
    pinModal.classList.add("hidden");
  });

  document.getElementById("btn-confirm-pin").addEventListener("click", validateBarberPin);

  pinInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      validateBarberPin();
    }
  });

  document.getElementById("btn-logout-admin").addEventListener("click", () => {
    adminPanel.classList.add("hidden");
  });

  const adminDateFilter = document.getElementById("admin-date-filter");
  adminDateFilter.addEventListener("change", renderAdminPanel);

  document.getElementById("btn-block-slot").addEventListener("click", () => {
    const date = adminDateFilter.value;
    const time = document.getElementById("block-slot-select").value;
    if (!date || !time) return;

    bookings.push({
      id: Date.now().toString(),
      serviceId: "bloqueio",
      serviceName: "Horário Bloqueado pelo Barbeiro",
      price: 0,
      date,
      time,
      clientName: "Bloqueio Manual",
      clientPhone: "-",
      status: "bloqueado",
      isBlocked: true
    });
    saveBookings();
    renderSlots();
    renderAdminPanel();
  });

  function renderAdminPanel() {
    const filterDate = adminDateFilter.value;
    const dayBookings = bookings
      .filter(b => b.date === filterDate && b.status !== "cancelado")
      .sort((a, b) => a.time.localeCompare(b.time));

    const activeClients = dayBookings.filter(b => !b.isBlocked);
    const revenue = activeClients.reduce((sum, b) => sum + b.price, 0);
    const allSlots = generateDailySlots();
    const occupiedTimes = dayBookings.map(b => b.time);
    const freeSlots = allSlots.filter(t => !occupiedTimes.includes(t));

    document.getElementById("stat-total").textContent = activeClients.length;
    document.getElementById("stat-revenue").textContent = `R$ ${revenue.toFixed(2).replace(".", ",")}`;
    document.getElementById("stat-free").textContent = freeSlots.length;

    const blockSelect = document.getElementById("block-slot-select");
    blockSelect.innerHTML = freeSlots.length
      ? freeSlots.map(t => `<option value="${t}">${t}</option>`).join("")
      : `<option value="">Sem horários livres</option>`;

    const listEl = document.getElementById("admin-list");
    if (!dayBookings.length) {
      listEl.innerHTML = `<p style="color: var(--text-muted); text-align:center;">Nenhum agendamento para ${formatDateBR(filterDate)}.</p>`;
      return;
    }

    listEl.innerHTML = dayBookings.map(item => `
      <div class="admin-item">
        <div class="admin-item-info">
          <strong>${item.time} — ${item.clientName}</strong>
          <p>${item.serviceName} ${item.clientPhone !== "-" ? `• ${item.clientPhone}` : ""} • Status: <em>${item.status}</em></p>
        </div>
        <div class="admin-item-actions">
          ${!item.isBlocked && item.status !== "concluido"
            ? `<button type="button" class="btn-small done" data-done="${item.id}">Concluir</button>`
            : ""}
          <button type="button" class="btn-small cancel" data-cancel="${item.id}">
            ${item.isBlocked ? "Desbloquear" : "Cancelar"}
          </button>
        </div>
      </div>
    `).join("");

    listEl.querySelectorAll("[data-done]").forEach(btn => {
      btn.addEventListener("click", () => {
        const target = bookings.find(b => b.id === btn.dataset.done);
        if (target) target.status = "concluido";
        saveBookings();
        renderAdminPanel();
      });
    });

    listEl.querySelectorAll("[data-cancel]").forEach(btn => {
      btn.addEventListener("click", () => {
        bookings = bookings.filter(b => b.id !== btn.dataset.cancel);
        saveBookings();
        renderSlots();
        renderAdminPanel();
      });
    });
  }

  // Inicialização
  renderAllSSMonograms();
  const initialDate = getNextValidDateISO();
  const dateInput = document.getElementById("date-input");
  dateInput.min = getTodayISO();
  dateInput.value = initialDate;
  adminDateFilter.value = initialDate;

  dateInput.addEventListener("change", renderSlots);
  loadServicesData().then(() => {
    renderSlots();
  });
});