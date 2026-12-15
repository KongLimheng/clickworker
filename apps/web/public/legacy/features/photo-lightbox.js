    function openPhotoLightbox(idx) {
      if (idx < 0 || idx >= companyPhotos.length) idx = 0;
      currentLightboxIdx = idx;
      const item = companyPhotos[currentLightboxIdx];
      const imgEl = document.getElementById('lightbox-img');
      imgEl.src = item.src;
      imgEl.alt = `${item.title} — ${item.sub}`;
      attachImageFallback(imgEl, item.title, item.accent);

      document.getElementById('lightbox-title').textContent = item.title;
      document.getElementById('lightbox-sub').textContent = item.sub;
      document.getElementById('lightbox-counter').textContent = `${currentLightboxIdx + 1} / ${companyPhotos.length}`;

      const modal = document.getElementById('lightbox-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function stepLightbox(dir) {
      currentLightboxIdx = (currentLightboxIdx + dir + companyPhotos.length) % companyPhotos.length;
      openPhotoLightbox(currentLightboxIdx);
    }

    function closePhotoLightbox() {
      const modal = document.getElementById('lightbox-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

