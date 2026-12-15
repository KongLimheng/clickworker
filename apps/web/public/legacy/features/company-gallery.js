    // Auth Modal State
    let authMode = 'login'; // 'login' | 'register'
    let authRole = 'seeker'; // 'seeker' | 'employer'

    // =====================================================================
    // COMPANY PHOTOS, FALLBACK GENERATOR & GALLERY
    // =====================================================================
    function createFallbackDataUri(label, accentHex = '#0066CC') {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 800;
        canvas.height = 600;
        const ctx = canvas.getContext('2d');
        if (!ctx) return '';

        const grad = ctx.createLinearGradient(0, 0, 800, 600);
        grad.addColorStop(0, '#0F172A');
        grad.addColorStop(1, accentHex);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 800, 600);

        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.beginPath();
        ctx.arc(680, 120, 180, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#E60000';
        ctx.fillRect(60, 190, 150, 34);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('#CLICKWORKER', 74, 213);

        ctx.font = 'bold 34px sans-serif';
        ctx.fillText('Clickworker Co., Ltd.', 60, 275);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = '22px sans-serif';
        ctx.fillText(label.slice(0, 56), 60, 325);

        return canvas.toDataURL('image/png');
      } catch (e) {
        return '';
      }
    }

    function attachImageFallback(imgEl, label, accentHex = '#0066CC') {
      if (!imgEl) return;
      imgEl.addEventListener('error', function onImgError() {
        imgEl.removeEventListener('error', onImgError);
        const fallbackUrl = createFallbackDataUri(label || 'Clickworker Office', accentHex);
        if (fallbackUrl) {
          imgEl.src = fallbackUrl;
        }
      });
    }

    const PHOTO_SRC = {
      meeting_library: "assets/photos/meeting-library.jpg",
      mezzanine_lounge: "assets/photos/mezzanine-lounge.jpg",
      mezzanine_seating: "assets/photos/mezzanine-seating.jpg",
      staircase_lounge: "assets/photos/staircase-lounge.jpg",
      team_portrait: "assets/photos/team-portrait.jpg",
      desk_workstation: "assets/photos/desk-workstation.jpg",
      desk_work: "assets/photos/desk-work.jpg",
      team_review: "assets/photos/team-review.jpg",
      smart_hub: "assets/photos/smart-hub.jpg"
    };

    const companyPhotos = [
      {
        key: "meeting_library",
        src: PHOTO_SRC.meeting_library,
        title: 'Meeting & Library Table Space',
        sub: 'Wood table, patchwork chairs & bookshelves • #ClickWorker',
        category: 'Workspace & Library',
        accent: "#0066CC",
        pos: ""
      },
      {
        key: "mezzanine_lounge",
        src: PHOTO_SRC.mezzanine_lounge,
        title: 'Mezzanine Lounge & Courtyard View',
        sub: 'Sectional sofa, lounge chairs & balcony railing',
        category: 'Lounges & Stairs',
        accent: "#0F172A",
        pos: ""
      },
      {
        key: "mezzanine_seating",
        src: PHOTO_SRC.mezzanine_seating,
        title: 'Upper Mezzanine Seating Area',
        sub: 'White round tables, patchwork chairs & wall organizer',
        category: 'Lounges & Stairs',
        accent: "#0066CC",
        pos: ""
      },
      {
        key: "staircase_lounge",
        src: PHOTO_SRC.staircase_lounge,
        title: 'Staircase & Indoor Greenery Lounge',
        sub: 'Dark steel stairs, pothos plant & comfortable sofa',
        category: 'Lounges & Stairs',
        accent: "#059669",
        pos: ""
      },
      {
        key: "team_portrait",
        src: PHOTO_SRC.team_portrait,
        title: 'Co-Founders & Team Portrait in Office',
        sub: 'Two team members in white & red polos beside bookshelf',
        category: 'Team & Leadership',
        accent: "#E60000",
        pos: "top"
      },
      {
        key: "desk_workstation",
        src: PHOTO_SRC.desk_workstation,
        title: 'Recruitment Team Workstation',
        sub: 'Dual-monitor desk beside the geometric steel window partition',
        category: 'Team at Work',
        accent: "#0066CC",
        pos: "top"
      },
      {
        key: "desk_work",
        src: PHOTO_SRC.desk_work,
        title: 'Focused Desk Work Session',
        sub: 'Team working on laptops beside the team photo wall',
        category: 'Team at Work',
        accent: "#059669",
        pos: "center"
      },
      {
        key: "team_review",
        src: PHOTO_SRC.team_review,
        title: 'Candidate Review & Team Check-in',
        sub: 'Colleagues gathered around the main desk to review work',
        category: 'Team at Work',
        accent: "#E60000",
        pos: "top"
      },
      {
        key: "smart_hub",
        src: PHOTO_SRC.smart_hub,
        title: 'Clickworker Smart Recruitment Hub',
        sub: 'AI-generated concept illustration • Smart Recruitment & Cloud ATS',
        category: 'Team & Leadership',
        accent: "#0F172A",
        pos: "center"
      }
    ];

    let activeGalleryTab = 'ALL';
    let currentLightboxIdx = 0;

    function setGalleryTab(tab) {
      activeGalleryTab = tab;
      document.querySelectorAll('.gtab-btn').forEach(btn => {
        if (btn.getAttribute('data-gtab') === tab) {
          btn.className = 'gtab-btn px-3.5 py-2 rounded-xl text-xs font-extrabold bg-cwBlue text-white transition';
        } else {
          btn.className = 'gtab-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition';
        }
      });
      renderCompanyGallery();
    }

    function renderCompanyGallery() {
      const grid = document.getElementById('company-gallery-grid');
      if (!grid) return;

      const filteredPhotos = activeGalleryTab === 'ALL'
        ? companyPhotos
        : companyPhotos.filter(p => p.category === activeGalleryTab);

      grid.innerHTML = filteredPhotos.map(photo => {
        const globalIdx = companyPhotos.findIndex(item => item.src === photo.src);
        const isPortrait = photo.pos === 'top';
        return `
          <figure onclick="openPhotoLightbox(${globalIdx})" class="group cursor-pointer bg-slate-50 rounded-2xl overflow-hidden border border-slate-200 hover:border-cwBlue shadow-2xs hover:shadow-lg transition flex flex-col justify-between">
            <div class="aspect-[4/3] overflow-hidden bg-slate-100 relative">
              <img
                src="${photo.src}"
                alt="${photo.title} — ${photo.sub}"
                class="gallery-photo-img w-full h-full object-cover ${isPortrait ? 'object-top' : 'object-center'} group-hover:scale-105 transition duration-500"
              />
              <span class="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-cwNavy/75 backdrop-blur-2xs text-white text-[10px] font-bold">
                ${photo.category}
              </span>
            </div>
            <figcaption class="p-4 flex items-center justify-between gap-2 bg-white border-t border-slate-100">
              <div>
                <div class="font-display font-bold text-sm text-cwNavy">${photo.title}</div>
                <div class="text-xs text-slate-500 mt-0.5">${photo.sub}</div>
              </div>
              <i class="fa-solid fa-expand text-slate-400 group-hover:text-cwBlue text-xs shrink-0"></i>
            </figcaption>
          </figure>
        `;
      }).join('');

      grid.querySelectorAll('.gallery-photo-img').forEach((imgEl, idx) => {
        const photoItem = filteredPhotos[idx];
        attachImageFallback(imgEl, photoItem ? photoItem.title : 'Clickworker Office', photoItem ? photoItem.accent : '#0066CC');
      });
    }


