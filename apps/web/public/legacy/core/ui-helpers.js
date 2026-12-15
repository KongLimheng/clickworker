    // =====================================================================
    // MOBILE MENU & TOAST HELPER
    // =====================================================================
    function toggleMobileMenu() {
      const menu = document.getElementById('mobile-menu');
      menu.classList.toggle('hidden');
    }

    function showToast(message) {
      const container = document.getElementById('toast-container');
      const toast = document.createElement('div');
      toast.className =
        'pointer-events-auto flex items-center gap-3 bg-cwNavy text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 text-xs sm:text-sm font-semibold transform transition-all duration-300 translate-y-2 opacity-0';
      toast.innerHTML = `
        <span class="w-2.5 h-2.5 rounded-full bg-cwRed shrink-0"></span>
        <span>${message}</span>
      `;
      container.appendChild(toast);

      requestAnimationFrame(() => {
        toast.classList.remove('translate-y-2', 'opacity-0');
      });

      setTimeout(() => {
        toast.classList.add('translate-y-2', 'opacity-0');
        setTimeout(() => toast.remove(), 300);
      }, 3500);
    }

