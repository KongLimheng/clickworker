    // Initialize Application on Load
    window.addEventListener('DOMContentLoaded', () => {
      populateSectors();
      document.querySelectorAll('img[data-photo-key]').forEach(imgEl => {
        const key = imgEl.getAttribute('data-photo-key');
        if (PHOTO_SRC[key]) imgEl.src = PHOTO_SRC[key];
        const matched = companyPhotos.find(p => p.src === imgEl.getAttribute('src'));
        attachImageFallback(imgEl, matched ? matched.title : `Clickworker ${key}`, matched ? matched.accent : '#0066CC');
      });

      renderAuthUI();
      updateSavedCountUI();
      filterJobs();
      renderAtsPipeline();
      updateApplicationsUI();
      renderCompanyGallery();
      initHeroSlider();
    });
