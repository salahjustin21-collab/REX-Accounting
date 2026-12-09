
export function startApp() {
  const root = document.getElementById("app-root");

  if (!root) {
    console.error("REX: App root element was not found.");
    return;
  }

  renderHome(root);
}

function renderHome(root) {
  root.innerHTML = `
    <main class="home-screen">
      <header class="app-header">
        <h1>REX</h1>
        <p>ACCOUNTING</p>
      </header>

      <section class="rooms-grid">
        <button class="room room-cycle" type="button">
          <span>01</span>
          <h2>الدورة المحاسبية</h2>
        </button>

        <button class="room room-knowledge" type="button">
          <span>02</span>
          <h2>مركز المعرفة</h2>
        </button>

        <button class="room room-saved" type="button">
          <span>03</span>
          <h2>المسائل المحفوظة</h2>
        </button>

        <button class="room room-guide" type="button">
          <span>04</span>
          <h2>دليل التطبيق</h2>
        </button>

        <button class="room room-special" type="button">
          <span>05</span>
          <h2>REX</h2>
        </button>
      </section>
    </main>
  `;
}
