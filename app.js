    (function () {
      'use strict';

      const _IS_PROD =
        window.location.hostname === 'ambader.web.id' ||
        window.location.hostname === 'www.ambader.web.id' ||
        window.location.hostname.endsWith('.vercel.app');

      const state = {
        currentResult: null,
        selectedFormatIdx: 0,
        history: [],
      };

      try {
        const savedHist = localStorage.getItem('ambader_history');
        if (savedHist) {
          const parsed = JSON.parse(savedHist);
          if (Array.isArray(parsed)) {
            state.history = parsed
              .filter((item) => item && typeof item.url === 'string' && /^https?:\/\//i.test(item.url))
              .slice(0, 15);
          }
        }
      } catch (_) {}

      if (window.lucide) window.lucide.createIcons();

      let lenis = null;
      if (window.Lenis) {
        lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
        if (window.gsap && window.ScrollTrigger) {
          lenis.on('scroll', ScrollTrigger.update);
          gsap.ticker.add((time) => lenis.raf(time * 1000));
          gsap.ticker.lagSmoothing(0);
        } else {
          const raf = (time) => {
            lenis.raf(time);
            requestAnimationFrame(raf);
          };
          requestAnimationFrame(raf);
        }
      }

      document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
        anchor.addEventListener('click', (e) => {
          const targetId = anchor.getAttribute('href');
          const targetEl = targetId ? document.querySelector(targetId) : null;
          if (targetEl) {
            e.preventDefault();
            if (lenis) lenis.scrollTo(targetEl, { offset: -70 });
            else targetEl.scrollIntoView({ behavior: 'smooth' });
          }
        });
      });

      if (window.gsap) {
        if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
        gsap.from('.hero-stagger', {
          y: 28,
          opacity: 0,
          duration: 0.65,
          stagger: 0.12,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });

        if (window.ScrollTrigger) {
          gsap.utils.toArray('.reveal-card').forEach((card, i) => {
            gsap.from(card, {
              scrollTrigger: {
                trigger: card,
                start: 'top 88%',
                once: true,
              },
              y: 24,
              opacity: 0,
              duration: 0.45,
              delay: (i % 4) * 0.06,
              ease: 'power2.out',
              clearProps: 'transform,opacity',
            });
          });
        }
      }

      const $ = (id) => document.getElementById(id);

      function isSafeHttpUrl(val) {
        return typeof val === 'string' && /^https?:\/\//i.test(val.trim());
      }

      function showToast(msg) {
        const t = $('toast');
        t.textContent = String(msg || '');
        t.classList.remove('hidden');
        if (window.Motion?.animate) {
          window.Motion.animate(t, { y: [16, 0], opacity: [0, 1] }, { duration: 0.2 });
        }
        clearTimeout(window._toastTimer);
        window._toastTimer = setTimeout(() => {
          t.classList.add('hidden');
        }, 2800);
      }

      function detectPlatform(url) {
        const u = (url || '').toLowerCase();
        if (/tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com/.test(u)) return 'tiktok';
        if (/instagram\.com|instagr\.am/.test(u)) return 'instagram';
        if (/twitter\.com|(?:^|\/|\.)x\.com\/|t\.co\//.test(u)) return 'twitter';
        if (/youtube\.com|youtu\.be|music\.youtube\.com/.test(u)) return 'youtube';
        if (/facebook\.com|fb\.watch|fb\.com/.test(u)) return 'facebook';
        if (/open\.spotify\.com|spotify\.link/.test(u)) return 'spotify';
        if (/soundcloud\.com|on\.soundcloud\.com/.test(u)) return 'soundcloud';
        if (/capcut\.com/.test(u)) return 'capcut';
        if (/videy\.co/.test(u)) return 'videy';
        if (isSafeHttpUrl(u)) return 'universal';
        return null;
      }

      function updatePlatformHighlight(url) {
        const plat = detectPlatform(url);
        const tag = $('detectedPlatformTag');
        document.querySelectorAll('.platform-chip').forEach((chip) => {
          const isMatch = chip.dataset.plat === plat;
          chip.classList.toggle('active', isMatch);
          if (isMatch && window.Motion?.animate) {
            window.Motion.animate(chip, { scale: [1, 1.08, 1] }, { duration: 0.22 });
          }
        });
        tag.textContent = plat ? `DETECTED: ${plat.toUpperCase()}` : 'AUTO-DETECT: READY';
        tag.style.background = plat ? '#FFE600' : '#F4F1EA';
      }

      function setPreviewMedia(data, activeFormat) {
        const videoEl = $('resultVideo');
        const imgEl = $('resultThumb');
        const audioWrap = $('resultAudioWrap');
        const audioEl = $('resultAudio');
        const fbEl = $('resultThumbFallback');

        // Reset all media players cleanly
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.removeAttribute('poster');
        videoEl.load();
        videoEl.classList.add('hidden');

        audioEl.pause();
        audioEl.removeAttribute('src');
        audioEl.load();
        audioWrap.classList.add('hidden');

        imgEl.removeAttribute('src');
        imgEl.classList.add('hidden');
        fbEl.classList.add('hidden');

        const fmt = activeFormat || (data.formats && data.formats[0]);

        if (_IS_PROD && fmt && isSafeHttpUrl(fmt.streamUrl)) {
          const inlineUrl = fmt.streamUrl + (fmt.streamUrl.includes('?') ? '&inline=1' : '?inline=1');

          if (fmt.type === 'video') {
            if (isSafeHttpUrl(data.thumbnail)) videoEl.poster = data.thumbnail;
            videoEl.src = inlineUrl;
            videoEl.classList.remove('hidden');
            return;
          }

          if (fmt.type === 'audio') {
            audioEl.src = inlineUrl;
            audioWrap.classList.remove('hidden');
            if (isSafeHttpUrl(data.thumbnail)) {
              imgEl.src = data.thumbnail;
              imgEl.classList.remove('hidden');
            }
            return;
          }

          if (fmt.type === 'image') {
            imgEl.src = inlineUrl;
            imgEl.classList.remove('hidden');
            return;
          }
        }

        if (_IS_PROD && isSafeHttpUrl(data.thumbnail)) {
          imgEl.src = data.thumbnail;
          imgEl.classList.remove('hidden');
          return;
        }

        // Demo / Fallback view
        fbEl.classList.remove('hidden');
        fbEl.replaceChildren();
        const line1 = document.createTextNode(String(data.platform || 'AMBADER').toUpperCase() + ' PREVIEW');
        const br = document.createElement('br');
        const line2 = document.createTextNode(fmt ? String(fmt.label || 'MEDIA READY') : 'MEDIA READY');
        fbEl.append(line1, br, line2);
      }

      async function runDemoExtract(url) {
        await new Promise((r) => setTimeout(r, 850));
        const plat = detectPlatform(url) || 'universal';
        const samples = {
          tiktok: {
            platform: 'tiktok',
            title: 'Tutorial Setup Home Server & Neo-Brutalism UI (No Watermark)',
            author: '@ambader.official',
            duration: '0:42',
            stats: { views: 184200, likes: 24500, comments: 612 },
            formats: [
              { id: 'd1', label: 'MP4 No Watermark (HD)', type: 'video', ext: 'mp4', quality: '1080p', streamUrl: '#demo-tt-hd' },
              { id: 'd2', label: 'MP4 Standard', type: 'video', ext: 'mp4', quality: '720p', streamUrl: '#demo-tt-sd' },
              { id: 'd3', label: 'Audio Original (MP3)', type: 'audio', ext: 'mp3', quality: '128kbps', streamUrl: '#demo-tt-mp3' },
            ],
          },
          instagram: {
            platform: 'instagram',
            title: 'Instagram Reels — Brutalist Motion Design Showcase',
            author: '@xs0ciety_hub',
            duration: '0:28',
            stats: { likes: 9420, comments: 184 },
            formats: [
              { id: 'd1', label: 'Video HD (MP4)', type: 'video', ext: 'mp4', quality: '1080p', streamUrl: '#demo-ig-mp4' },
              { id: 'd2', label: 'Cover Image (JPG)', type: 'image', ext: 'jpg', quality: 'Original', streamUrl: '#demo-ig-jpg' },
            ],
          },
          twitter: {
            platform: 'twitter',
            title: 'X / Twitter Media Clip — High Bitrate Stream',
            author: '@ambader_id',
            duration: '0:55',
            stats: null,
            formats: [
              { id: 'd1', label: 'Video 1080p MP4', type: 'video', ext: 'mp4', quality: '1080p', streamUrl: '#demo-tw-1080' },
              { id: 'd2', label: 'Video 720p MP4', type: 'video', ext: 'mp4', quality: '720p', streamUrl: '#demo-tw-720' },
              { id: 'd3', label: 'Audio MP3', type: 'audio', ext: 'mp3', quality: '128kbps', streamUrl: '#demo-tw-mp3' },
            ],
          },
          youtube: {
            platform: 'youtube',
            title: 'YouTube HD Video & Audio Stream',
            author: 'xs0ciety HUB',
            duration: '3:32',
            stats: { views: 1240000, likes: 89200 },
            formats: [
              { id: 'd1', label: 'Video 1080p (MP4)', type: 'video', ext: 'mp4', quality: '1080p', streamUrl: '#demo-yt-1080' },
              { id: 'd2', label: 'Video 720p (MP4)', type: 'video', ext: 'mp4', quality: '720p', streamUrl: '#demo-yt-720' },
              { id: 'd3', label: 'Audio (192kbps M4A)', type: 'audio', ext: 'm4a', quality: '192kbps', streamUrl: '#demo-yt-m4a' },
            ],
          },
          spotify: {
            platform: 'spotify',
            title: 'Midnight Brutalism (Studio Mix)',
            author: 'AmbaDer Audio',
            duration: '3:18',
            stats: null,
            formats: [
              { id: 'd1', label: 'Audio MP3 (320kbps)', type: 'audio', ext: 'mp3', quality: '320kbps', streamUrl: '#demo-sp-mp3' },
            ],
          },
          soundcloud: {
            platform: 'soundcloud',
            title: 'SoundCloud Original Track — Mastered',
            author: 'AmbaDer Beats',
            duration: '2:45',
            stats: null,
            formats: [
              { id: 'd1', label: 'Audio MP3 (Original)', type: 'audio', ext: 'mp3', quality: 'Original', streamUrl: '#demo-sc-mp3' },
              { id: 'd2', label: 'Audio OPUS (HQ)', type: 'audio', ext: 'opus', quality: 'HQ', streamUrl: '#demo-sc-opus' },
            ],
          },
        };

        return (
          samples[plat] || {
            platform: plat,
            title: 'Universal Media Extraction Result',
            author: 'Creator',
            duration: '1:10',
            stats: null,
            formats: [
              { id: 'd1', label: 'Video HD (MP4)', type: 'video', ext: 'mp4', quality: 'HD', streamUrl: '#demo-uni-mp4' },
              { id: 'd2', label: 'Audio (MP3)', type: 'audio', ext: 'mp3', quality: '128kbps', streamUrl: '#demo-uni-mp3' },
            ],
          }
        );
      }

      function renderResult(data) {
        state.currentResult = data;
        state.selectedFormatIdx = 0;

        $('resultBox').classList.remove('hidden');
        $('resultPlatformBadge').textContent = String(data.platform || 'MEDIA').toUpperCase();
        $('resultAuthor').textContent = String(data.author || '');
        $('resultTitle').textContent = String(data.title || 'Media Ready');

        const formats = Array.isArray(data.formats) ? data.formats : [];
        setPreviewMedia(data, formats[0]);

        const durEl = $('resultDuration');
        if (data.duration) {
          durEl.textContent = String(data.duration);
          durEl.classList.remove('hidden');
        } else {
          durEl.classList.add('hidden');
        }

        const statsEl = $('resultStats');
        statsEl.replaceChildren();
        if (data.stats) {
          const items = [
            data.stats.views != null ? `👁 ${Number(data.stats.views).toLocaleString('id-ID')}` : null,
            data.stats.likes != null ? `♥ ${Number(data.stats.likes).toLocaleString('id-ID')}` : null,
            data.stats.comments != null ? `💬 ${Number(data.stats.comments).toLocaleString('id-ID')}` : null,
          ].filter(Boolean);
          items.forEach((txt) => {
            const span = document.createElement('span');
            span.className = 'bg-[#F4F1EA] border border-[#0D0D0D] px-2 py-0.5';
            span.textContent = txt;
            statsEl.appendChild(span);
          });
        }

        $('formatCountLabel').textContent = `${formats.length} opsi`;
        const list = $('formatList');
        list.replaceChildren();

        formats.forEach((fmt, idx) => {
          const card = document.createElement('button');
          card.type = 'button';
          card.className = `format-card text-left p-3 bg-white flex items-center justify-between gap-2 ${idx === 0 ? 'selected' : ''}`;

          const left = document.createElement('div');
          left.className = 'min-w-0';

          const labelEl = document.createElement('div');
          labelEl.className = 'font-bold text-sm truncate';
          labelEl.textContent = String(fmt.label || 'Media');

          const subEl = document.createElement('div');
          subEl.className = 'font-mono-tech text-[11px] text-neutral-600 uppercase';
          subEl.textContent = `${String(fmt.ext || 'mp4')} • ${String(fmt.quality || 'HD')}`;

          left.append(labelEl, subEl);

          const typeBadge = document.createElement('span');
          typeBadge.className = 'font-mono-tech text-[10px] font-bold px-2 py-0.5 border border-[#0D0D0D] bg-[#F4F1EA] uppercase shrink-0';
          typeBadge.textContent = String(fmt.type || 'file');

          card.append(left, typeBadge);
          card.addEventListener('click', () => {
            state.selectedFormatIdx = idx;
            list.querySelectorAll('.format-card').forEach((el, i) => {
              el.classList.toggle('selected', i === idx);
            });
            setPreviewMedia(data, fmt);
          });
          list.appendChild(card);
        });

        if (window.Motion?.animate) {
          window.Motion.animate($('resultBox'), { y: [18, 0], opacity: [0, 1] }, { duration: 0.28 });
        }
      }

      function addToHistory(url, data) {
        if (!isSafeHttpUrl(url)) return;
        const entry = {
          url,
          platform: String(data.platform || 'media'),
          title: String(data.title || 'Media'),
          ts: Date.now(),
        };
        state.history = [entry, ...state.history.filter((h) => h.url !== url)].slice(0, 15);
        try {
          localStorage.setItem('ambader_history', JSON.stringify(state.history));
        } catch (_) {}
        renderHistory();
      }

      function renderHistory() {
        $('historyCount').textContent = String(state.history.length);
        const list = $('historyList');
        list.replaceChildren();

        if (!state.history.length) {
          const empty = document.createElement('div');
          empty.className = 'brutal-box-sm p-4 font-mono-tech text-xs text-neutral-600 text-center';
          empty.textContent = 'Belum ada riwayat ekstraksi.';
          list.appendChild(empty);
          return;
        }

        state.history.forEach((item) => {
          const card = document.createElement('div');
          card.className = 'brutal-box-sm p-3 bg-white space-y-1.5';

          const top = document.createElement('div');
          top.className = 'flex items-center justify-between gap-2';

          const platSpan = document.createElement('span');
          platSpan.className = 'bg-[#FFE600] border border-[#0D0D0D] px-1.5 py-0.5 font-mono-tech text-[10px] font-bold uppercase';
          platSpan.textContent = String(item.platform || 'MEDIA');

          const timeSpan = document.createElement('span');
          timeSpan.className = 'font-mono-tech text-[10px] text-neutral-500';
          timeSpan.textContent = new Date(item.ts).toLocaleTimeString('id-ID');

          top.append(platSpan, timeSpan);

          const titleDiv = document.createElement('div');
          titleDiv.className = 'font-bold text-xs line-clamp-1';
          titleDiv.textContent = String(item.title || 'Media');

          const reloadBtn = document.createElement('button');
          reloadBtn.type = 'button';
          reloadBtn.className = 'text-[11px] font-mono-tech underline font-bold text-[#FF4D00]';
          reloadBtn.textContent = 'Muat Ulang Tautan →';
          reloadBtn.addEventListener('click', () => {
            if (!isSafeHttpUrl(item.url)) return;
            $('urlInput').value = item.url;
            updatePlatformHighlight(item.url);
            $('clearBtn').classList.remove('hidden');
            $('historyModal').classList.add('hidden');
            $('extractForm').dispatchEvent(new Event('submit'));
          });

          card.append(top, titleDiv, reloadBtn);
          list.appendChild(card);
        });
      }

      $('urlInput').addEventListener('input', (e) => {
        const val = e.target.value.trim();
        $('clearBtn').classList.toggle('hidden', !val);
        updatePlatformHighlight(val);
      });

      $('clearBtn').addEventListener('click', () => {
        $('urlInput').value = '';
        $('clearBtn').classList.add('hidden');
        updatePlatformHighlight('');
        $('urlInput').focus();
      });

      $('pasteBtn').addEventListener('click', async () => {
        try {
          const text = await navigator.clipboard.readText();
          if (text) {
            $('urlInput').value = text.trim();
            $('clearBtn').classList.remove('hidden');
            updatePlatformHighlight(text.trim());
            showToast('Tautan ditempel!');
          }
        } catch {
          $('urlInput').focus();
          showToast('Tekan Ctrl+V untuk menempel tautan');
        }
      });

      document.querySelectorAll('.sample-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const url = btn.dataset.url;
          if (!isSafeHttpUrl(url)) return;
          $('urlInput').value = url;
          $('clearBtn').classList.remove('hidden');
          updatePlatformHighlight(url);
          $('extractForm').dispatchEvent(new Event('submit'));
        });
      });

      $('extractForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const url = $('urlInput').value.trim();
        if (!isSafeHttpUrl(url)) {
          $('errorMessage').textContent = 'URL tidak valid. Harus diawali http:// atau https://';
          $('errorBox').classList.remove('hidden');
          return;
        }

        $('errorBox').classList.add('hidden');
        $('resultBox').classList.add('hidden');
        $('loadingBox').classList.remove('hidden');
        $('extractBtn').disabled = true;

        const start = Date.now();
        const timerInterval = setInterval(() => {
          $('loadingTimer').textContent = `${((Date.now() - start) / 1000).toFixed(1)}s`;
        }, 100);

        try {
          let data;
          if (!_IS_PROD) {
            $('loadingStatusText').textContent = 'MEMPROSES MEDIA DI AMBADER ENGINE...';
            data = await runDemoExtract(url);
          } else {
            $('loadingStatusText').textContent = 'MENGHUBUNGKAN KE AMBADER ENGINE...';
            const res = await fetch('/api/extract', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url }),
            });
            const rawText = await res.text();
            let json;
            try {
              json = JSON.parse(rawText);
            } catch {
              throw new Error(`Respons server tidak valid (HTTP ${res.status})`);
            }
            if (!res.ok || !json.success) {
              throw new Error(json.error || `HTTP ${res.status}`);
            }
            data = json.data;
          }

          renderResult(data);
          addToHistory(url, data);
          showToast('Ekstraksi berhasil!');
        } catch (err) {
          $('errorMessage').textContent = err.message || 'Terjadi kesalahan saat mengekstrak tautan.';
          $('errorBox').classList.remove('hidden');
        } finally {
          clearInterval(timerInterval);
          $('loadingBox').classList.add('hidden');
          $('extractBtn').disabled = false;
        }
      });

      $('downloadSelectedBtn').addEventListener('click', () => {
        if (!state.currentResult?.formats?.length) return;
        const fmt = state.currentResult.formats[state.selectedFormatIdx];
        if (!fmt) return;

        if (!_IS_PROD) {
          showToast(`Siap mengunduh ${String(fmt.label)} (Preview Mode).`);
          return;
        }

        if (!isSafeHttpUrl(fmt.streamUrl)) {
          showToast('Tautan unduhan tidak valid');
          return;
        }

        const a = document.createElement('a');
        a.href = fmt.streamUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();
        showToast(`Mengunduh ${String(fmt.label)}...`);
      });

      $('copyLinkBtn').addEventListener('click', async () => {
        if (!state.currentResult?.formats?.length) return;
        const fmt = state.currentResult.formats[state.selectedFormatIdx];
        const urlToCopy = !_IS_PROD
          ? `https://ambader.web.id/#media-${String(fmt.id || 'ready')}`
          : (isSafeHttpUrl(fmt.streamUrl) ? fmt.streamUrl : '');

        if (!urlToCopy) return;

        try {
          await navigator.clipboard.writeText(urlToCopy);
        } catch {
          const ta = document.createElement('textarea');
          ta.value = urlToCopy;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        showToast('Tautan terenkripsi disalin!');
      });

      $('openHistoryBtn').addEventListener('click', () => $('historyModal').classList.remove('hidden'));
      $('closeHistoryBtn').addEventListener('click', () => $('historyModal').classList.add('hidden'));
      $('clearHistoryBtn').addEventListener('click', () => {
        state.history = [];
        try { localStorage.removeItem('ambader_history'); } catch (_) {}
        renderHistory();
        showToast('Riwayat dibersihkan');
      });

      // ============================================================
      // CONSOLE MENU, MODE SWITCHER, FACE SWAP & TEMP MAIL
      // ============================================================
      let tmPollTimer = null;

      function switchConsoleMode(mode) {
        $('utilitiesMenu').classList.add('hidden');
        $('downloaderPanel').classList.toggle('hidden', mode !== 'downloader');
        $('faceSwapPanel').classList.toggle('hidden', mode !== 'faceswap');
        $('tempMailPanel').classList.toggle('hidden', mode !== 'tempmail');
        $('iqcPanel').classList.toggle('hidden', mode !== 'iqc');
        $('dokterPanel').classList.toggle('hidden', mode !== 'dokter');
        $('stalkPanel').classList.toggle('hidden', mode !== 'stalk');
        $('templateViralPanel').classList.toggle('hidden', mode !== 'templateviral');
        $('extraPanel').classList.toggle('hidden', mode !== 'extra');

        if (mode === 'faceswap') {
          $('consoleActiveLabel').textContent = 'MODE: FACE SWAP AI';
          $('detectedPlatformTag').textContent = 'UTILITY: FACE SWAP';
        } else if (mode === 'tempmail') {
          $('consoleActiveLabel').textContent = 'MODE: TEMP MAIL';
          $('detectedPlatformTag').textContent = 'UTILITY: TEMP MAIL';
          initTempMail();
        } else if (mode === 'iqc') {
          $('consoleActiveLabel').textContent = 'MODE: IQC CHAT';
          $('detectedPlatformTag').textContent = 'UTILITY: IQC';
        } else if (mode === 'dokter') {
          $('consoleActiveLabel').textContent = 'MODE: CEK DOKTER';
          $('detectedPlatformTag').textContent = 'UTILITY: KKI + SDMK';
          initDokterPanel();
        } else if (mode === 'stalk') {
          $('consoleActiveLabel').textContent = 'MODE: PROFILE STALK';
          $('detectedPlatformTag').textContent = 'UTILITY: STALK';
        } else if (mode === 'templateviral') {
          $('consoleActiveLabel').textContent = 'MODE: TEMPLATE VIRAL';
          $('detectedPlatformTag').textContent = 'UTILITY: TEMPLATE';
          initTemplateViralPanel();
        } else if (mode === 'extra') {
          $('consoleActiveLabel').textContent = 'MODE: EXTRA TOOLS';
          $('detectedPlatformTag').textContent = 'UTILITY: EXTRA';
        } else {
          $('consoleActiveLabel').textContent = 'MODE: MEDIA DOWNLOADER';
          updatePlatformHighlight($('urlInput').value.trim());
        }

        if (mode !== 'tempmail' && tmPollTimer) {
          clearInterval(tmPollTimer);
          tmPollTimer = null;
        }
      }

      $('menuToggleBtn').addEventListener('click', () => $('utilitiesMenu').classList.toggle('hidden'));
      $('menuCloseBtn').addEventListener('click', () => $('utilitiesMenu').classList.add('hidden'));
      $('menuDownloaderBtn').addEventListener('click', () => switchConsoleMode('downloader'));
      $('menuFaceSwapBtn').addEventListener('click', () => switchConsoleMode('faceswap'));
      $('menuTempMailBtn').addEventListener('click', () => switchConsoleMode('tempmail'));
      $('fsBackBtn').addEventListener('click', () => switchConsoleMode('downloader'));
      $('tmBackBtn').addEventListener('click', () => switchConsoleMode('downloader'));
      $('menuIqcBtn').addEventListener('click', () => switchConsoleMode('iqc'));
      $('iqcBackBtn').addEventListener('click', () => switchConsoleMode('downloader'));
      $('menuDokterBtn').addEventListener('click', () => switchConsoleMode('dokter'));
      $('dokterBackBtn').addEventListener('click', () => switchConsoleMode('downloader'));
      $('menuStalkBtn').addEventListener('click', () => switchConsoleMode('stalk'));
      $('stalkBackBtn').addEventListener('click', () => switchConsoleMode('downloader'));
      $('menuTemplateViralBtn').addEventListener('click', () => switchConsoleMode('templateviral'));
      $('tvBackBtn').addEventListener('click', () => switchConsoleMode('downloader'));
      $('menuExtraBtn').addEventListener('click', () => switchConsoleMode('extra'));
      $('extraBackBtn').addEventListener('click', () => switchConsoleMode('downloader'));

      // ============================================================
      // TEMPLATE VIRAL (Browse, Preview, Job, Resolve & Import)
      // ============================================================
      const tvState = {
        initialized: false,
        nextCursor: null,
        lastResolveKey: null,
        lastResolveResult: null,
        lastImportId: null,
      };

      function showTvStatus(msg) {
        const el = $('tvStatusBox');
        el.textContent = msg;
        el.classList.remove('hidden');
      }
      function hideTvStatus() {
        $('tvStatusBox').classList.add('hidden');
      }
      function showTvError(msg) {
        const el = $('tvErrorBox');
        el.textContent = msg;
        el.classList.remove('hidden');
      }
      function hideTvError() {
        $('tvErrorBox').classList.add('hidden');
      }

      async function callTemplateViral(payload) {
        const res = await fetch('/api/templateviral', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          throw new Error(json.error || `Gagal (HTTP ${res.status})`);
        }
        return json;
      }

      function switchTvTab(tab) {
        const isBrowse = tab === 'browse';
        $('tvBrowseSection').classList.toggle('hidden', !isBrowse);
        $('tvResolveSection').classList.toggle('hidden', isBrowse);
        $('tvTabBrowseBtn').classList.toggle('bg-[#FFE600]', isBrowse);
        $('tvTabBrowseBtn').classList.toggle('bg-white', !isBrowse);
        $('tvTabResolveBtn').classList.toggle('bg-[#FFE600]', !isBrowse);
        $('tvTabResolveBtn').classList.toggle('bg-white', isBrowse);
        hideTvError();
        hideTvStatus();
      }

      function initTemplateViralPanel() {
        if (tvState.initialized) return;
        tvState.initialized = true;
        loadTvTemplates(false);
      }

      async function checkTvHealth() {
        const badge = $('tvHealthBadge');
        badge.textContent = 'STATUS: ...';
        try {
          const json = await callTemplateViral({ mode: 'healthz' });
          const ok = json.data?.ok !== false;
          badge.textContent = ok ? 'STATUS: ONLINE' : 'STATUS: DEGRADED';
          badge.className = `font-mono-tech text-[10px] font-bold uppercase px-2 py-1 border-2 border-[#0D0D0D] rounded-lg ${ok ? 'bg-[#00E572]' : 'bg-[#FFE600]'}`;
        } catch {
          badge.textContent = 'STATUS: ERROR';
          badge.className = 'font-mono-tech text-[10px] font-bold uppercase px-2 py-1 border-2 border-[#0D0D0D] rounded-lg bg-[#FF4D00] text-white';
        }
      }

      function renderTvCard(item) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'brutal-btn bg-white hover:bg-[#FFE600] p-2 text-left flex flex-col gap-1.5 overflow-hidden';

        const mediaWrap = document.createElement('div');
        mediaWrap.className = 'w-full aspect-[9/14] bg-[#0D0D0D] border-2 border-[#0D0D0D] rounded-lg overflow-hidden relative flex items-center justify-center';
        if (item.coverUrl) {
          const img = document.createElement('img');
          img.src = item.coverUrl;
          img.alt = String(item.title || item.id || 'Template');
          img.loading = 'lazy';
          img.className = 'w-full h-full object-cover';
          mediaWrap.appendChild(img);
        } else {
          const ph = document.createElement('span');
          ph.className = 'font-mono-tech text-[10px] text-neutral-400';
          ph.textContent = 'NO COVER';
          mediaWrap.appendChild(ph);
        }

        const title = document.createElement('div');
        title.className = 'font-bold text-[11px] leading-tight line-clamp-2 w-full';
        title.textContent = String(item.title || item.name || `Template ${item.id || ''}`);

        const meta = document.createElement('div');
        meta.className = 'font-mono-tech text-[9px] text-neutral-600 uppercase truncate w-full';
        meta.textContent = [item.app, item.kind, item.id ? `#${item.id}` : ''].filter(Boolean).join(' · ') || 'TEMPLATE';

        card.appendChild(mediaWrap);
        card.appendChild(title);
        card.appendChild(meta);
        card.addEventListener('click', () => openTvDetail(item));
        return card;
      }

      async function openTvDetail(item) {
        hideTvError();
        const box = $('tvDetailBox');
        const media = $('tvDetailMedia');
        const jsonEl = $('tvDetailJson');
        $('tvDetailTitle').textContent = String(item.title || item.name || `Template ${item.id || ''}`);
        media.replaceChildren();
        if (item.previewUrl) {
          const vid = document.createElement('video');
          vid.src = item.previewUrl;
          vid.controls = true;
          vid.playsInline = true;
          vid.className = 'w-full max-h-72 bg-black border-2 border-[#0D0D0D] rounded-lg';
          media.appendChild(vid);
          media.classList.remove('hidden');
        } else if (item.coverUrl) {
          const img = document.createElement('img');
          img.src = item.coverUrl;
          img.alt = String(item.title || 'Cover');
          img.className = 'max-h-72 mx-auto border-2 border-[#0D0D0D] rounded-lg';
          media.appendChild(img);
          media.classList.remove('hidden');
        } else {
          media.classList.add('hidden');
        }

        jsonEl.textContent = 'Memuat detail job template...';
        box.classList.remove('hidden');
        box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

        if (!item.id) {
          jsonEl.textContent = JSON.stringify(item, null, 2);
          return;
        }
        try {
          const res = await callTemplateViral({ mode: 'job', id: String(item.id) });
          jsonEl.textContent = JSON.stringify(res.data, null, 2);
        } catch (err) {
          jsonEl.textContent = `Gagal mengambil job: ${err.message}`;
        }
      }

      async function loadTvTemplates(append = false) {
        hideTvError();
        showTvStatus(append ? 'Memuat halaman berikutnya...' : 'Memuat daftar template...');
        if (!append) {
          $('tvGrid').replaceChildren();
          tvState.nextCursor = null;
        }

        const payload = {
          mode: 'templates',
          kind: $('tvKindSelect').value || 'all',
          limit: 12,
          seed: '8',
          q: $('tvSearchInput').value.trim() || undefined,
          app: $('tvAppInput').value.trim() || undefined,
          cursor: append ? tvState.nextCursor : undefined,
        };

        try {
          const json = await callTemplateViral(payload);
          const data = json.data || {};
          const items = Array.isArray(data.items) ? data.items : [];
          const grid = $('tvGrid');

          if (!append && items.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'col-span-2 sm:col-span-3 p-4 text-center font-mono-tech text-xs text-neutral-600 border-2 border-dashed border-[#0D0D0D] rounded-xl';
            empty.textContent = 'Tidak ada template ditemukan.';
            grid.appendChild(empty);
          } else {
            items.forEach((it) => grid.appendChild(renderTvCard(it)));
          }

          if (data.counts) {
            $('tvCountBar').textContent = `Total: ${JSON.stringify(data.counts)}`;
            $('tvCountBar').classList.remove('hidden');
          } else {
            $('tvCountBar').classList.add('hidden');
          }

          tvState.nextCursor = data.next ?? null;
          $('tvLoadMoreWrap').classList.toggle('hidden', tvState.nextCursor === null || tvState.nextCursor === undefined || tvState.nextCursor === '');
          hideTvStatus();
        } catch (err) {
          hideTvStatus();
          showTvError(err.message || 'Gagal memuat template.');
        }
      }

      $('tvTabBrowseBtn').addEventListener('click', () => switchTvTab('browse'));
      $('tvTabResolveBtn').addEventListener('click', () => switchTvTab('resolve'));
      $('tvHealthBtn').addEventListener('click', checkTvHealth);
      $('tvSearchBtn').addEventListener('click', () => loadTvTemplates(false));
      $('tvSearchInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') loadTvTemplates(false);
      });
      $('tvKindSelect').addEventListener('change', () => loadTvTemplates(false));
      $('tvLoadMoreBtn').addEventListener('click', () => loadTvTemplates(true));
      $('tvDetailCloseBtn').addEventListener('click', () => {
        $('tvDetailBox').classList.add('hidden');
        $('tvDetailMedia').replaceChildren();
      });

      function renderTvPresets(resolveResult) {
        const wrap = $('tvPresetsWrap');
        const list = $('tvPresetsList');
        list.replaceChildren();
        const presets = Array.isArray(resolveResult?.presets) ? resolveResult.presets : [];
        if (!presets.length) {
          wrap.classList.add('hidden');
          return;
        }
        presets.forEach((p, idx) => {
          const row = document.createElement('div');
          row.className = 'flex items-center justify-between gap-2 p-2 border-2 border-[#0D0D0D] rounded-lg bg-[#F4F1EA]';

          const info = document.createElement('div');
          info.className = 'min-w-0 flex-1';

          const title = document.createElement('div');
          title.className = 'font-bold text-[11px] truncate';
          title.textContent = String(p?.title || p?.name || p?.label || p?.app || `Preset #${idx + 1}`);

          const sub = document.createElement('div');
          sub.className = 'font-mono-tech text-[9px] text-neutral-600 truncate';
          const presetUrl = p?.url || p?.link || p?.template_url || '';
          sub.textContent = [p?.app || p?.platform, presetUrl].filter(Boolean).join(' · ') || 'URL tidak tersedia';

          info.appendChild(title);
          info.appendChild(sub);
          row.appendChild(info);

          if (presetUrl && /^https?:\/\//i.test(presetUrl)) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'brutal-btn bg-[#C4B5FD] hover:bg-[#FFE600] px-2.5 py-1.5 font-mono-tech text-[10px] font-bold uppercase shrink-0';
            btn.textContent = 'Import';
            btn.addEventListener('click', () => runTvImport(presetUrl, resolveResult?.post || null));
            row.appendChild(btn);
          }

          list.appendChild(row);
        });
        wrap.classList.remove('hidden');
      }

      async function runTvImport(targetUrl, sourcePost = null) {
        hideTvError();
        if (!/^https?:\/\/.+/i.test(targetUrl)) {
          showTvError('Masukkan URL preset/template yang valid (http/https).');
          return;
        }
        showTvStatus('Mengirim import template...');
        try {
          const payload = { mode: 'import', url: targetUrl };
          if (sourcePost && typeof sourcePost === 'object') {
            payload.source_post = sourcePost;
          }
          const json = await callTemplateViral(payload);
          tvState.lastImportId = json.data?.id || json.data?.import_id || null;
          $('tvCheckImportBtn').classList.toggle('hidden', !tvState.lastImportId);
          $('tvResultPre').textContent = JSON.stringify(json.data, null, 2);
          $('tvResultPre').classList.remove('hidden');
          hideTvStatus();
        } catch (err) {
          hideTvStatus();
          showTvError(err.message || 'Gagal mengimport template.');
        }
      }

      function renderTvBlueprint(data) {
        const card = $('tvBlueprintCard');
        const media = $('tvBpMedia');
        const slotsEl = $('tvBpSlots');
        const tpl = data?.template || null;
        const bp = data?.blueprint || null;
        if (!tpl && !bp) {
          card.classList.add('hidden');
          return;
        }
        const title = tpl?.title || tpl?.name || bp?.meta?.title || bp?.id || tpl?.id || 'Template';
        $('tvBpTitle').textContent = String(title);
        $('tvBpStage').textContent = String(data?.stage || 'READY').replace(/_/g, ' ').toUpperCase();

        media.replaceChildren();
        const previewUrl = bp?.previewUrl || tpl?.previewUrl || '';
        const coverUrl = bp?.coverUrl || tpl?.coverUrl || '';
        if (previewUrl) {
          const vid = document.createElement('video');
          vid.src = previewUrl;
          if (coverUrl) vid.poster = coverUrl;
          vid.controls = true;
          vid.playsInline = true;
          vid.preload = 'metadata';
          vid.className = 'w-full max-h-72 bg-black border-2 border-[#0D0D0D] rounded-lg';
          vid.addEventListener('error', () => {
            if (!coverUrl) return;
            media.replaceChildren();
            const img = document.createElement('img');
            img.src = coverUrl;
            img.alt = String(title);
            img.className = 'max-h-72 mx-auto border-2 border-[#0D0D0D] rounded-lg';
            media.appendChild(img);
          });
          media.appendChild(vid);
          media.classList.remove('hidden');
        } else if (coverUrl) {
          const img = document.createElement('img');
          img.src = coverUrl;
          img.alt = String(title);
          img.className = 'max-h-72 mx-auto border-2 border-[#0D0D0D] rounded-lg';
          media.appendChild(img);
          media.classList.remove('hidden');
        } else {
          media.classList.add('hidden');
        }

        const counts = bp?.counts || {};
        const engine = bp?.engine || tpl?.app || data?.preset?.app || '';
        $('tvBpCounts').textContent = [
          engine ? `Engine: ${String(engine).toUpperCase()}` : '',
          counts.slots !== undefined ? `Slot: ${counts.slots}` : '',
          counts.texts !== undefined ? `Teks: ${counts.texts}` : '',
          counts.media !== undefined ? `Media: ${counts.media}` : '',
          counts.audio !== undefined ? `Audio: ${counts.audio}` : '',
          counts.shaders !== undefined ? `Shader: ${counts.shaders}` : '',
          counts.layers !== undefined ? `Layer: ${counts.layers}` : '',
        ].filter(Boolean).join(' · ') || 'Detail template dimuat.';

        slotsEl.replaceChildren();
        const slots = Array.isArray(bp?.slots) ? bp.slots : [];
        if (slots.length) {
          slots.forEach((s) => {
            const tile = document.createElement('label');
            tile.className = 'border-2 border-[#0D0D0D] rounded-lg overflow-hidden bg-[#F4F1EA] flex flex-col cursor-pointer hover:bg-[#FFE600] transition-colors';
            tile.title = `Klik untuk pilih foto Slot #${s.index}`;

            const imgWrap = document.createElement('div');
            imgWrap.className = 'w-full aspect-square bg-[#0D0D0D]/10 flex items-center justify-center overflow-hidden relative';

            const img = document.createElement('img');
            img.alt = `Slot ${s.index}`;
            img.loading = 'lazy';
            img.className = 'w-full h-full object-cover';
            if (s.placeholderUrl) {
              img.src = s.placeholderUrl;
              img.addEventListener('error', () => {
                img.classList.add('hidden');
              });
            } else {
              img.classList.add('hidden');
            }
            imgWrap.appendChild(img);

            const fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.accept = 'image/jpeg,image/png,image/webp';
            fileInput.className = 'hidden';
            fileInput.addEventListener('change', (ev) => {
              const file = ev.target.files?.[0];
              if (!file) return;
              const objUrl = URL.createObjectURL(file);
              img.src = objUrl;
              img.classList.remove('hidden');
              cap.textContent = `#${s.index} · TERPILIH`;
            });

            const cap = document.createElement('div');
            cap.className = 'p-1 text-center font-mono-tech text-[9px] font-bold uppercase border-t-2 border-[#0D0D0D]';
            const dims = s.width && s.height ? `${s.width}×${s.height}` : s.type || 'photo';
            cap.textContent = `#${s.index} · ${dims} (Ganti)`;

            tile.appendChild(imgWrap);
            tile.appendChild(fileInput);
            tile.appendChild(cap);
            slotsEl.appendChild(tile);
          });
          slotsEl.classList.remove('hidden');
        } else {
          slotsEl.classList.add('hidden');
        }

        $('tvBpNote').textContent = bp?.render_note || '';
        card.classList.remove('hidden');
      }

      $('tvCreateBtn').addEventListener('click', async () => {
        hideTvError();
        const url = $('tvLinkInput').value.trim();
        if (!/^https?:\/\/.+/i.test(url)) {
          showTvError('Masukkan URL yang valid (TikTok, YouTube, CapCut, atau Alight Motion).');
          return;
        }
        $('tvCreateBtn').disabled = true;
        showTvStatus('Mencari template, auto-import & memuat blueprint slot...');
        try {
          const json = await callTemplateViral({
            mode: 'create',
            url,
            autoImport: true,
            includeBlueprint: true,
            maxPolls: 4,
            pollIntervalMs: 2000,
          });
          tvState.lastResolveKey = json.data?.key || null;
          tvState.lastImportId = json.data?.importId || null;
          $('tvCheckQueueBtn').classList.toggle('hidden', !tvState.lastResolveKey);
          $('tvCheckImportBtn').classList.toggle('hidden', !tvState.lastImportId);
          renderTvBlueprint(json.data);
          renderTvPresets({ post: json.data?.post, presets: json.data?.presets || (json.data?.preset ? [json.data.preset] : []) });
          $('tvResultPre').textContent = JSON.stringify(json.data, null, 2);
          $('tvResultPre').classList.remove('hidden');
          hideTvStatus();
        } catch (err) {
          hideTvStatus();
          showTvError(err.message || 'Gagal membuat template dari link.');
        } finally {
          $('tvCreateBtn').disabled = false;
        }
      });

      $('tvResolveBtn').addEventListener('click', async () => {
        hideTvError();
        const url = $('tvLinkInput').value.trim();
        if (!/^https?:\/\/.+/i.test(url)) {
          showTvError('Masukkan URL yang valid (http/https).');
          return;
        }
        showTvStatus('Meresolve link template...');
        try {
          const json = await callTemplateViral({ mode: 'resolve', url });
          tvState.lastResolveKey = json.data?.key || null;
          tvState.lastResolveResult = json.data?.result || null;
          $('tvCheckQueueBtn').classList.toggle('hidden', !tvState.lastResolveKey);
          renderTvPresets(tvState.lastResolveResult);
          $('tvResultPre').textContent = JSON.stringify(json.data, null, 2);
          $('tvResultPre').classList.remove('hidden');
          hideTvStatus();
        } catch (err) {
          hideTvStatus();
          showTvError(err.message || 'Gagal meresolve link.');
        }
      });

      $('tvCheckQueueBtn').addEventListener('click', async () => {
        if (!tvState.lastResolveKey) return;
        hideTvError();
        showTvStatus('Mengecek antrian resolve...');
        try {
          const json = await callTemplateViral({ mode: 'resolve_queue', key: tvState.lastResolveKey });
          $('tvResultPre').textContent = JSON.stringify(json.data, null, 2);
          $('tvResultPre').classList.remove('hidden');
          hideTvStatus();
        } catch (err) {
          hideTvStatus();
          showTvError(err.message || 'Gagal mengecek antrian.');
        }
      });

      $('tvImportBtn').addEventListener('click', () => {
        const url = $('tvLinkInput').value.trim();
        runTvImport(url, tvState.lastResolveResult?.post || null);
      });

      $('tvCheckImportBtn').addEventListener('click', async () => {
        if (!tvState.lastImportId) return;
        hideTvError();
        showTvStatus('Mengecek status import...');
        try {
          const json = await callTemplateViral({ mode: 'import_status', id: String(tvState.lastImportId) });
          $('tvResultPre').textContent = JSON.stringify(json.data, null, 2);
          $('tvResultPre').classList.remove('hidden');
          hideTvStatus();
        } catch (err) {
          hideTvStatus();
          showTvError(err.message || 'Gagal mengecek status import.');
        }
      });

      // ============================================================
      // PROFILE STALK (Roblox, GitHub, Pinterest, FF + Optional Keys)
      // ============================================================
      const STALK_PLACEHOLDERS = {
        roblox: 'Contoh: Linkmon99',
        github: 'Contoh: torvalds',
        pinterest: 'Contoh: dims',
        freefire: 'Contoh: 470699855',
        instagram: 'Contoh: cristiano',
        tiktok: 'Contoh: mrbeast',
        youtube: 'Contoh: mrbeast',
        discord: 'Contoh: 297574907510784000',
      };

      $('stalkPlatformSelect').addEventListener('change', () => {
        const plat = $('stalkPlatformSelect').value;
        $('stalkQueryInput').setAttribute('placeholder', STALK_PLACEHOLDERS[plat] || 'Username / UID');
      });

      $('stalkSubmitBtn').addEventListener('click', async () => {
        $('stalkErrorBox').classList.add('hidden');
        $('stalkResultBox').classList.add('hidden');

        const platform = $('stalkPlatformSelect').value;
        const query = $('stalkQueryInput').value.trim();
        if (!query) {
          $('stalkErrorBox').textContent = 'Masukkan username atau UID terlebih dahulu.';
          $('stalkErrorBox').classList.remove('hidden');
          return;
        }

        $('stalkLoadingBox').classList.remove('hidden');
        $('stalkSubmitBtn').disabled = true;
        const start = Date.now();
        const timer = setInterval(() => {
          $('stalkTimer').textContent = `${((Date.now() - start) / 1000).toFixed(1)}s`;
        }, 100);

        try {
          const res = await fetch('/api/stalk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ platform, query }),
          });
          const text = await res.text();
          let json;
          try {
            json = JSON.parse(text);
          } catch {
            throw new Error(`Respons server tidak valid (HTTP ${res.status})`);
          }
          if (!res.ok || !json.success) {
            throw new Error(json.error || `Gagal mengambil profil (HTTP ${res.status})`);
          }

          const d = json.data || {};
          $('stalkResultTitle').textContent = d.title || query;
          $('stalkResultSubtitle').textContent = d.subtitle || '';

          const av = $('stalkAvatarImg');
          if (typeof d.avatar === 'string' && (d.avatar.startsWith('/api/v1/thumb?t=') || /^https?:\/\//i.test(d.avatar))) {
            av.src = d.avatar;
            av.classList.remove('hidden');
          } else {
            av.classList.add('hidden');
            av.removeAttribute('src');
          }

          const linkEl = $('stalkProfileLink');
          if (typeof d.profileUrl === 'string' && /^https?:\/\//i.test(d.profileUrl)) {
            linkEl.href = d.profileUrl;
            linkEl.classList.remove('hidden');
          } else {
            linkEl.classList.add('hidden');
            linkEl.setAttribute('href', '#');
          }

          const statsGrid = $('stalkStatsGrid');
          statsGrid.textContent = '';
          const stats = Array.isArray(d.stats) ? d.stats : [];
          if (stats.length) {
            stats.forEach((s) => {
              const card = document.createElement('div');
              card.className = 'p-2.5 bg-[#F4F1EA] border-2 border-[#0D0D0D] rounded-xl text-center';
              const val = document.createElement('div');
              val.className = 'font-bold text-sm';
              val.textContent = String(s.value ?? '-');
              const lbl = document.createElement('div');
              lbl.className = 'font-mono-tech text-[10px] uppercase text-neutral-600';
              lbl.textContent = String(s.label ?? '');
              card.appendChild(val);
              card.appendChild(lbl);
              statsGrid.appendChild(card);
            });
            statsGrid.classList.remove('hidden');
          } else {
            statsGrid.classList.add('hidden');
          }

          const fieldsObj = {};
          (Array.isArray(d.fields) ? d.fields : []).forEach((f) => {
            if (f && f.label) fieldsObj[String(f.label)] = String(f.value ?? '-');
          });
          renderKeyValueRows($('stalkFieldsBox'), fieldsObj);

          $('stalkResultBox').classList.remove('hidden');
        } catch (err) {
          $('stalkErrorBox').textContent = err.message || 'Gagal mengambil data profil.';
          $('stalkErrorBox').classList.remove('hidden');
        } finally {
          clearInterval(timer);
          $('stalkLoadingBox').classList.add('hidden');
          $('stalkSubmitBtn').disabled = false;
        }
      });

      // ============================================================
      // CEK DOKTER KKI (MANUAL CAPTCHA) + SATUSEHAT SDMK
      // ============================================================
      const dokterState = {
        sessionId: '',
        selectedId: '',
        selectedName: '',
        strNumber: '',
        initialized: false,
      };

      const isSafeDataImage = (url) =>
        typeof url === 'string' && /^data:image\/(png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=]+$/i.test(url);

      function showDokterError(msg) {
        $('dokterErrorBox').textContent = msg || 'Terjadi kesalahan.';
        $('dokterErrorBox').classList.remove('hidden');
      }

      function clearDokterError() {
        $('dokterErrorBox').classList.add('hidden');
        $('dokterErrorBox').textContent = '';
      }

      function startDokterLoading(label) {
        $('dokterLoadingText').textContent = label || 'MEMPROSES...';
        $('dokterTimer').textContent = '0.0s';
        $('dokterLoadingBox').classList.remove('hidden');
        const start = Date.now();
        const timerId = setInterval(() => {
          $('dokterTimer').textContent = `${((Date.now() - start) / 1000).toFixed(1)}s`;
        }, 100);
        return () => {
          clearInterval(timerId);
          $('dokterLoadingBox').classList.add('hidden');
        };
      }

      async function callDokterApi(payload) {
        const res = await fetch('/api/dokter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const text = await res.text();
        let json;
        try {
          json = JSON.parse(text);
        } catch {
          throw new Error(`Respons server tidak valid (HTTP ${res.status})`);
        }
        if (!res.ok || !json.success) {
          throw new Error(json.error || `Gagal memproses (HTTP ${res.status})`);
        }
        return json.data;
      }

      function renderKeyValueRows(container, obj) {
        container.textContent = '';
        const entries = Object.entries(obj || {});
        if (!entries.length) {
          const empty = document.createElement('div');
          empty.className = 'text-neutral-500';
          empty.textContent = 'Tidak ada data.';
          container.appendChild(empty);
          return;
        }
        for (const [k, v] of entries) {
          const row = document.createElement('div');
          row.className = 'flex flex-col sm:flex-row sm:items-start gap-0.5 sm:gap-2 py-1 border-b border-dashed border-neutral-300 last:border-b-0';
          const keyEl = document.createElement('span');
          keyEl.className = 'font-bold text-neutral-700 sm:w-40 shrink-0';
          keyEl.textContent = k;
          const valEl = document.createElement('span');
          valEl.className = 'break-words';
          valEl.textContent = String(v);
          row.appendChild(keyEl);
          row.appendChild(valEl);
          container.appendChild(row);
        }
      }

      async function loadDokterSearchCaptcha() {
        clearDokterError();
        const img = $('dokterCaptchaImg');
        const placeholder = $('dokterCaptchaPlaceholder');
        img.classList.add('hidden');
        placeholder.textContent = 'Memuat...';
        placeholder.classList.remove('hidden');

        try {
          const data = await callDokterApi({
            action: 'captcha_search',
            sessionId: dokterState.sessionId || undefined,
          });
          dokterState.sessionId = data.sessionId || '';
          if (isSafeDataImage(data.captchaImage)) {
            img.src = data.captchaImage;
            img.classList.remove('hidden');
            placeholder.classList.add('hidden');
          } else {
            placeholder.textContent = 'Gagal';
            showDokterError('Format gambar captcha tidak valid.');
          }
        } catch (err) {
          placeholder.textContent = 'Gagal';
          showDokterError(err.message);
        }
      }

      async function loadDokterDetailCaptcha() {
        clearDokterError();
        const img = $('dokterDetailCaptchaImg');
        const placeholder = $('dokterDetailCaptchaPlaceholder');
        img.classList.add('hidden');
        placeholder.textContent = 'Memuat...';
        placeholder.classList.remove('hidden');
        $('dokterDetailCaptchaInput').value = '';

        try {
          const data = await callDokterApi({
            action: 'captcha_detail',
            sessionId: dokterState.sessionId,
          });
          if (isSafeDataImage(data.captchaImage)) {
            img.src = data.captchaImage;
            img.classList.remove('hidden');
            placeholder.classList.add('hidden');
          } else {
            placeholder.textContent = 'Gagal';
            showDokterError('Format captcha detail tidak valid.');
          }
        } catch (err) {
          placeholder.textContent = 'Gagal';
          showDokterError(err.message);
        }
      }

      function initDokterPanel() {
        if (!dokterState.initialized) {
          dokterState.initialized = true;
          loadDokterSearchCaptcha();
        }
      }

      function renderDokterResults(results) {
        const list = $('dokterResultsList');
        list.textContent = '';
        $('dokterResultsCount').textContent = String(results.length);
        $('dokterResultsBox').classList.remove('hidden');

        if (!results.length) {
          const empty = document.createElement('div');
          empty.className = 'p-4 text-center bg-[#F4F1EA] border-2 border-dashed border-[#0D0D0D] rounded-xl font-mono-tech text-xs text-neutral-600';
          empty.textContent = 'Data tidak ditemukan atau kode captcha salah. Muat ulang captcha lalu coba lagi.';
          list.appendChild(empty);
          return;
        }

        for (const item of results) {
          const row = document.createElement('div');
          row.className = 'flex items-center justify-between gap-2 p-2.5 bg-[#F4F1EA] border-2 border-[#0D0D0D] rounded-xl';

          const nameEl = document.createElement('span');
          nameEl.className = 'font-bold text-xs min-w-0 break-words';
          nameEl.textContent = item.nama;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'brutal-btn bg-[#FFE600] hover:bg-[#00E572] px-3 py-1.5 font-mono-tech text-[10px] font-bold uppercase shrink-0';
          btn.textContent = 'Lihat Detail';
          btn.addEventListener('click', () => {
            dokterState.selectedId = item.id;
            dokterState.selectedName = item.nama;
            $('dokterSelectedName').textContent = item.nama;
            $('dokterDetailResultBox').classList.add('hidden');
            $('dokterSatusehatBox').classList.add('hidden');
            $('dokterDetailCaptchaBox').classList.remove('hidden');
            loadDokterDetailCaptcha();
          });

          row.appendChild(nameEl);
          row.appendChild(btn);
          list.appendChild(row);
        }
      }

      async function fetchSatusehatProfile(noStr, autoScroll = false) {
        clearDokterError();
        const clean = String(noStr || '').trim();
        if (!clean) {
          showDokterError('Masukkan Nomor STR terlebih dahulu.');
          return;
        }

        $('dokterSatusehatBox').classList.add('hidden');
        const stopLoading = startDokterLoading('MEMUAT PROFIL SATUSEHAT...');
        $('dokterStrDirectBtn').disabled = true;
        $('dokterLoadSatusehatBtn').disabled = true;

        try {
          const data = await callDokterApi({ action: 'satusehat', noStr: clean });
          const photoWrap = $('dokterSatusehatPhotoWrap');
          const photo = $('dokterSatusehatPhoto');
          const modalImg = $('dokterPhotoModalImg');
          if (isSafeDataImage(data.fotoDataUrl)) {
            photo.src = data.fotoDataUrl;
            modalImg.src = data.fotoDataUrl;
            photoWrap.classList.remove('hidden');
          } else {
            photoWrap.classList.add('hidden');
            photo.removeAttribute('src');
            modalImg.removeAttribute('src');
          }
          renderKeyValueRows($('dokterSatusehatFields'), data.profile);
          $('dokterSatusehatBox').classList.remove('hidden');
          if (autoScroll && $('dokterSatusehatBox').scrollIntoView) {
            $('dokterSatusehatBox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        } catch (err) {
          showDokterError(err.message);
        } finally {
          stopLoading();
          $('dokterStrDirectBtn').disabled = false;
          $('dokterLoadSatusehatBtn').disabled = false;
        }
      }

      $('dokterRefreshCaptchaBtn').addEventListener('click', loadDokterSearchCaptcha);
      $('dokterRefreshDetailCaptchaBtn').addEventListener('click', loadDokterDetailCaptcha);
      $('dokterCancelDetailBtn').addEventListener('click', () => {
        $('dokterDetailCaptchaBox').classList.add('hidden');
      });

      $('dokterSearchBtn').addEventListener('click', async () => {
        clearDokterError();
        $('dokterDetailCaptchaBox').classList.add('hidden');
        $('dokterDetailResultBox').classList.add('hidden');
        $('dokterSatusehatBox').classList.add('hidden');

        const nama = $('dokterNameInput').value.trim();
        const profesi = $('dokterProfesiSelect').value;
        const captcha = $('dokterCaptchaInput').value.trim();

        if (nama.length < 2) {
          showDokterError('Masukkan nama dokter (minimal 2 karakter).');
          return;
        }
        if (!captcha) {
          showDokterError('Ketik kode captcha terlebih dahulu.');
          return;
        }

        const stopLoading = startDokterLoading('MENCARI DOKTER DI KKI...');
        $('dokterSearchBtn').disabled = true;
        try {
          const data = await callDokterApi({
            action: 'search',
            sessionId: dokterState.sessionId,
            nama,
            profesi,
            captcha,
          });
          dokterState.sessionId = data.sessionId || dokterState.sessionId;
          renderDokterResults(Array.isArray(data.results) ? data.results : []);
        } catch (err) {
          showDokterError(err.message);
        } finally {
          stopLoading();
          $('dokterSearchBtn').disabled = false;
          $('dokterCaptchaInput').value = '';
          loadDokterSearchCaptcha();
        }
      });

      $('dokterFetchDetailBtn').addEventListener('click', async () => {
        clearDokterError();
        const captcha = $('dokterDetailCaptchaInput').value.trim();
        if (!captcha) {
          showDokterError('Ketik kode captcha detail terlebih dahulu.');
          return;
        }

        const stopLoading = startDokterLoading('MENGAMBIL DETAIL KKI...');
        $('dokterFetchDetailBtn').disabled = true;
        try {
          const data = await callDokterApi({
            action: 'detail',
            sessionId: dokterState.sessionId,
            id: dokterState.selectedId,
            captcha,
          });
          $('dokterDetailCaptchaBox').classList.add('hidden');
          renderKeyValueRows($('dokterDetailFields'), data.detail);

          if (data.strNumber) {
            dokterState.strNumber = data.strNumber;
            $('dokterStrBadge').textContent = `STR: ${data.strNumber}`;
            $('dokterStrBadge').classList.remove('hidden');
            $('dokterLoadSatusehatBtn').classList.remove('hidden');
            $('dokterStrDirectInput').value = data.strNumber;
          } else {
            dokterState.strNumber = '';
            $('dokterStrBadge').classList.add('hidden');
            $('dokterLoadSatusehatBtn').classList.add('hidden');
          }

          $('dokterDetailResultBox').classList.remove('hidden');
          if (data.strNumber) {
            fetchSatusehatProfile(data.strNumber, true);
          }
        } catch (err) {
          showDokterError(err.message);
          loadDokterDetailCaptcha();
        } finally {
          stopLoading();
          $('dokterFetchDetailBtn').disabled = false;
        }
      });

      $('dokterLoadSatusehatBtn').addEventListener('click', () => {
        fetchSatusehatProfile(dokterState.strNumber);
      });

      $('dokterStrDirectBtn').addEventListener('click', () => {
        fetchSatusehatProfile($('dokterStrDirectInput').value);
      });

      function closeDokterPhotoModal() {
        $('dokterPhotoModal').classList.add('hidden');
      }

      $('dokterSatusehatPhotoBtn').addEventListener('click', () => {
        const srcUrl = $('dokterPhotoModalImg').getAttribute('src') || '';
        if (isSafeDataImage(srcUrl)) {
          $('dokterPhotoModal').classList.remove('hidden');
        }
      });

      $('dokterPhotoModalClose').addEventListener('click', closeDokterPhotoModal);
      $('dokterPhotoModal').addEventListener('click', (e) => {
        if (e.target === $('dokterPhotoModal')) closeDokterPhotoModal();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !$('dokterPhotoModal').classList.contains('hidden')) {
          closeDokterPhotoModal();
        }
      });

      $('iqcSubmitBtn').addEventListener('click', async () => {
        $('iqcErrorBox').classList.add('hidden');
        $('iqcResultBox').classList.add('hidden');

        const text = $('iqcTextInput').value.trim();
        if (!text) {
          $('iqcErrorBox').textContent = 'Masukkan teks chat terlebih dahulu.';
          $('iqcErrorBox').classList.remove('hidden');
          return;
        }

        const provider = $('iqcProviderInput').value.trim() || 'INDOSAT';
        const jam = $('iqcJamInput').value.trim();
        const baterai = parseInt($('iqcBateraiInput').value || '100', 10) || 100;

        $('iqcLoadingBox').classList.remove('hidden');
        $('iqcSubmitBtn').disabled = true;
        const start = Date.now();
        const timer = setInterval(() => {
          $('iqcTimer').textContent = `${((Date.now() - start) / 1000).toFixed(1)}s`;
        }, 100);

        try {
          if (!_IS_PROD) {
            await new Promise((r) => setTimeout(r, 600));
            const canvas = document.createElement('canvas');
            canvas.width = 640;
            canvas.height = 360;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#0D0D0D';
            ctx.fillRect(0, 0, 640, 360);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 20px sans-serif';
            ctx.fillText(`${provider}   ${jam || '18:20'}   ${baterai}%`, 36, 48);
            ctx.fillStyle = '#00E572';
            ctx.fillRect(36, 120, 568, 120);
            ctx.fillStyle = '#0D0D0D';
            ctx.font = 'bold 26px sans-serif';
            ctx.fillText(text.slice(0, 32), 60, 190);
            const demoUrl = canvas.toDataURL('image/png');
            $('iqcResultImg').src = demoUrl;
            $('iqcDownloadLink').href = demoUrl;
            $('iqcResultBox').classList.remove('hidden');
            showToast('Gambar IQC dibuat (Preview Mode)');
            return;
          }

          const res = await fetch('/api/iqc', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, provider, jam, baterai }),
          });
          const rawText = await res.text();
          let json;
          try {
            json = JSON.parse(rawText);
          } catch {
            throw new Error(`Respons server tidak valid (HTTP ${res.status})`);
          }
          if (!res.ok || !json.success || !json.data?.outputDataUrl) {
            throw new Error(json.error || `HTTP ${res.status}`);
          }
          const out = json.data.outputDataUrl;
          if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(out)) {
            throw new Error('Format output gambar tidak valid');
          }
          $('iqcResultImg').src = out;
          $('iqcDownloadLink').href = out;
          $('iqcResultBox').classList.remove('hidden');
          showToast('Gambar IQC berhasil dibuat!');
        } catch (err) {
          $('iqcErrorBox').textContent = err.message || 'Gagal membuat gambar IQC.';
          $('iqcErrorBox').classList.remove('hidden');
        } finally {
          clearInterval(timer);
          $('iqcLoadingBox').classList.add('hidden');
          $('iqcSubmitBtn').disabled = false;
        }
      });

      // --- TEMP MAIL (mail.tm) ---
      const TM_API = 'https://api.mail.tm';
      const tmState = {
        email: null,
        password: null,
        token: null,
        accountId: null,
        activeMsgId: null,
        demoMessages: [
          {
            id: 'demo-1',
            subject: 'Kode Verifikasi AmbaDer: 849201',
            from: { address: 'noreply@ambader.web.id', name: 'AmbaDer Auth' },
            createdAt: new Date().toISOString(),
            body: 'Halo! Ini adalah contoh email masuk di Temp Mail AmbaDer.\nKode OTP kamu: 849201',
          },
        ],
      };

      try {
        const savedTm = JSON.parse(localStorage.getItem('ambader_tempmail') || 'null');
        if (savedTm && savedTm.email && savedTm.token) {
          Object.assign(tmState, savedTm);
        }
      } catch (_) {}

      function saveTmState() {
        try {
          localStorage.setItem(
            'ambader_tempmail',
            JSON.stringify({
              email: tmState.email,
              password: tmState.password,
              token: tmState.token,
              accountId: tmState.accountId,
            })
          );
        } catch (_) {}
      }

      function genTmCreds(domain) {
        const hex = Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
        const num = Math.floor(Math.random() * 90) + 10;
        const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';
        let pwd = '';
        for (let i = 0; i < 14; i++) pwd += chars[Math.floor(Math.random() * chars.length)];
        return { address: `${hex}${num}@${domain}`, password: pwd };
      }

      async function createTempMailAccount() {
        $('tmStatusBadge').textContent = 'MEMBUAT...';
        $('tmEmailBox').textContent = 'Membuat alamat email baru...';
        $('tmReaderBox').classList.add('hidden');

        if (!_IS_PROD) {
          tmState.email = `ambader${Math.floor(1000 + Math.random() * 9000)}@mail.tm`;
          tmState.token = 'demo-token';
          $('tmEmailBox').textContent = tmState.email;
          $('tmStatusBadge').textContent = 'PREVIEW';
          renderTmInbox(tmState.demoMessages);
          return;
        }

        try {
          const res = await fetch('/api/tempmail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'create' }),
          });
          const json = await res.json();
          if (!res.ok || !json.success || !json.email) {
            throw new Error(json.message || json.error || `HTTP ${res.status}`);
          }

          tmState.email = json.email;
          tmState.password = json.password;
          tmState.token = json.token;
          tmState.accountId = json.id;
          saveTmState();

          $('tmEmailBox').textContent = tmState.email;
          $('tmStatusBadge').textContent = 'AKTIF • 5S';
          await fetchTmInbox();
        } catch (err) {
          $('tmEmailBox').textContent = err.message || 'Gagal memuat email';
          $('tmStatusBadge').textContent = 'ERROR';
        }
      }

      function renderTmInbox(messages) {
        const list = $('tmInboxList');
        list.textContent = '';
        $('tmInboxCount').textContent = String(messages.length);

        if (!messages.length) {
          const empty = document.createElement('div');
          empty.className = 'p-6 text-center bg-white border-2 border-dashed border-[#0D0D0D] rounded-xl font-mono-tech text-xs text-neutral-600';
          empty.textContent = 'Belum ada email masuk. Inbox otomatis dicek tiap 5 detik.';
          list.appendChild(empty);
          return;
        }

        messages.forEach((m) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'w-full text-left brutal-box-sm p-3 bg-white hover:bg-[#FFE600] transition-colors space-y-1';

          const top = document.createElement('div');
          top.className = 'flex items-center justify-between gap-2 font-mono-tech text-[10px] text-neutral-600';

          const sender = document.createElement('span');
          sender.className = 'font-bold text-[#0D0D0D] truncate';
          sender.textContent = m.from?.address || 'Pengirim';

          const time = document.createElement('span');
          time.textContent = m.createdAt ? new Date(m.createdAt).toLocaleTimeString('id-ID') : '';

          top.append(sender, time);

          const subj = document.createElement('div');
          subj.className = 'font-bold text-xs line-clamp-1';
          subj.textContent = m.subject || '(tanpa subjek)';

          btn.append(top, subj);
          btn.addEventListener('click', () => openTmMessage(m.id));
          list.appendChild(btn);
        });
      }

      async function fetchTmInbox() {
        if (!tmState.token) return;
        if (!_IS_PROD) {
          renderTmInbox(tmState.demoMessages);
          return;
        }
        try {
          const res = await fetch('/api/tempmail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'check', email: tmState.email, password: tmState.password }),
          });
          if (res.status === 401) {
            await createTempMailAccount();
            return;
          }
          const json = await res.json();
          if (!res.ok || !json.success) return;
          const normalized = (json.messages || []).map((m) => ({
            ...m,
            from: typeof m.from === 'string' ? { address: m.from, name: m.fromName || '' } : m.from,
          }));
          renderTmInbox(normalized);
        } catch (_) {}
      }

      async function openTmMessage(id) {
        tmState.activeMsgId = id;
        if (!_IS_PROD) {
          const msg = tmState.demoMessages.find((x) => x.id === id);
          if (!msg) return;
          $('tmMsgSubject').textContent = msg.subject;
          $('tmMsgMeta').textContent = `Dari: ${msg.from?.address || '?'} • ${new Date(msg.createdAt).toLocaleString('id-ID')}`;
          $('tmMsgBody').textContent = msg.body;
          $('tmReaderBox').classList.remove('hidden');
          return;
        }
        try {
          const res = await fetch('/api/tempmail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'read', email: tmState.email, password: tmState.password, id }),
          });
          const json = await res.json();
          if (!res.ok || !json.success || !json.message) return;
          const m = {
            ...json.message,
            from: typeof json.message.from === 'string' ? { address: json.message.from } : json.message.from,
          };
          $('tmMsgSubject').textContent = m.subject || '(tanpa subjek)';
          $('tmMsgMeta').textContent = `Dari: ${m.from?.address || '?'} • ${new Date(m.createdAt).toLocaleString('id-ID')}`;
          $('tmMsgBody').textContent = m.body || '(pesan kosong)';

          const vBar = $('tmVerifyBar');
          vBar.textContent = '';
          const v = m.verification || {};
          if (v.primaryCode) {
            const codeBtn = document.createElement('button');
            codeBtn.type = 'button';
            codeBtn.className = 'brutal-btn bg-[#FFE600] px-3 py-1.5 font-mono-tech text-xs font-bold flex items-center gap-1.5';
            codeBtn.textContent = `SALIN OTP: ${String(v.primaryCode)}`;
            codeBtn.addEventListener('click', async () => {
              try { await navigator.clipboard.writeText(String(v.primaryCode)); } catch {}
              showToast(`Kode OTP ${String(v.primaryCode)} disalin!`);
            });
            vBar.appendChild(codeBtn);
          }
          if (v.primaryLink && isSafeHttpUrl(v.primaryLink)) {
            const linkA = document.createElement('a');
            linkA.href = v.primaryLink;
            linkA.target = '_blank';
            linkA.rel = 'noopener noreferrer';
            linkA.className = 'brutal-btn bg-[#00E572] px-3 py-1.5 font-mono-tech text-xs font-bold uppercase';
            linkA.textContent = 'BUKA LINK VERIFIKASI ↗';
            vBar.appendChild(linkA);
          }
          vBar.classList.toggle('hidden', !vBar.children.length);
          $('tmReaderBox').classList.remove('hidden');
        } catch (_) {
          showToast('Gagal membaca isi email');
        }
      }

      function initTempMail() {
        if (tmState.email && tmState.token) {
          $('tmEmailBox').textContent = tmState.email;
          $('tmStatusBadge').textContent = _IS_PROD ? 'AKTIF • 5S' : 'PREVIEW';
          fetchTmInbox();
        } else {
          createTempMailAccount();
        }
        if (!tmPollTimer) {
          tmPollTimer = setInterval(fetchTmInbox, 5000);
        }
      }

      $('tmCopyBtn').addEventListener('click', async () => {
        if (!tmState.email) return;
        try {
          await navigator.clipboard.writeText(tmState.email);
        } catch {
          const ta = document.createElement('textarea');
          ta.value = tmState.email;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        showToast('Email sementara disalin!');
      });

      $('tmNewBtn').addEventListener('click', () => {
        localStorage.removeItem('ambader_tempmail');
        tmState.email = null;
        tmState.token = null;
        createTempMailAccount();
      });

      $('tmRefreshBtn').addEventListener('click', () => {
        fetchTmInbox();
        showToast('Kotak masuk diperbarui');
      });

      $('tmMsgCloseBtn').addEventListener('click', () => $('tmReaderBox').classList.add('hidden'));
      $('tmMsgDeleteBtn').addEventListener('click', async () => {
        if (!tmState.activeMsgId) return;
        if (_IS_PROD && tmState.token) {
          await fetch('/api/tempmail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delete', token: tmState.token, id: tmState.activeMsgId }),
          }).catch(() => {});
        } else {
          tmState.demoMessages = tmState.demoMessages.filter((x) => x.id !== tmState.activeMsgId);
        }
        $('tmReaderBox').classList.add('hidden');
        fetchTmInbox();
        showToast('Pesan dihapus');
      });

      let fsSourceDataUrl = '';
      let fsTargetDataUrl = '';

      function compressImageFile(file, maxDim = 1024, quality = 0.85) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
          reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('Format gambar tidak didukung'));
            img.onload = () => {
              let { width, height } = img;
              if (width > maxDim || height > maxDim) {
                const ratio = Math.min(maxDim / width, maxDim / height);
                width = Math.round(width * ratio);
                height = Math.round(height * ratio);
              }
              const canvas = document.createElement('canvas');
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(img, 0, 0, width, height);
              resolve({
                dataUrl: canvas.toDataURL('image/jpeg', quality),
                width,
                height,
              });
            };
            img.src = reader.result;
          };
          reader.readAsDataURL(file);
        });
      }

      async function handleFsFileChange(inputEl, previewEl, boxEl, metaEl, setter) {
        const file = inputEl.files && inputEl.files[0];
        if (!file) return;
        try {
          const { dataUrl, width, height } = await compressImageFile(file);
          setter(dataUrl);
          previewEl.src = dataUrl;
          previewEl.classList.remove('hidden');
          boxEl.classList.add('hidden');
          metaEl.textContent = `${width}x${height} • READY`;
        } catch (err) {
          showToast(err.message || 'Gagal memuat gambar');
        }
      }

      $('fsSourceInput').addEventListener('change', () =>
        handleFsFileChange($('fsSourceInput'), $('fsSourcePreview'), $('fsSourceBox'), $('fsSourceMeta'), (v) => {
          fsSourceDataUrl = v;
        })
      );

      $('fsTargetInput').addEventListener('change', () =>
        handleFsFileChange($('fsTargetInput'), $('fsTargetPreview'), $('fsTargetBox'), $('fsTargetMeta'), (v) => {
          fsTargetDataUrl = v;
        })
      );

      $('fsSubmitBtn').addEventListener('click', async () => {
        $('fsErrorBox').classList.add('hidden');
        $('fsResultBox').classList.add('hidden');

        if (!fsSourceDataUrl || !fsTargetDataUrl) {
          $('fsErrorBox').textContent = 'Pilih Foto Wajah dan Foto Target terlebih dahulu.';
          $('fsErrorBox').classList.remove('hidden');
          return;
        }
        if (!$('fsConsentCheck').checked) {
          $('fsErrorBox').textContent = 'Centang persetujuan penggunaan yang sah terlebih dahulu.';
          $('fsErrorBox').classList.remove('hidden');
          return;
        }

        $('fsLoadingBox').classList.remove('hidden');
        $('fsSubmitBtn').disabled = true;
        const start = Date.now();
        const timer = setInterval(() => {
          $('fsTimer').textContent = `${((Date.now() - start) / 1000).toFixed(1)}s`;
        }, 100);

        try {
          let resultData;
          if (!_IS_PROD) {
            await new Promise((r) => setTimeout(r, 900));
            resultData = {
              outputDataUrl: fsTargetDataUrl,
              elapsedMs: Date.now() - start,
            };
          } else {
            const [srcBlob, tgtBlob] = await Promise.all([
              fetch(fsSourceDataUrl).then((r) => r.blob()),
              fetch(fsTargetDataUrl).then((r) => r.blob()),
            ]);
            const fd = new FormData();
            fd.append('source', srcBlob, 'source.jpg');
            fd.append('target', tgtBlob, 'target.jpg');

            const endpoints = [
              'https://api-face-swap.vercel.app/api/faceswapai',
              'https://api-face-swap.vercel.app/api/faceswap',
            ];
            let res;
            for (const ep of endpoints) {
              res = await fetch(ep, { method: 'POST', body: fd });
              if (res.status !== 404) break;
            }

            const rawText = await res.text();
            let json;
            try {
              json = JSON.parse(rawText);
            } catch {
              if (res.status === 504) throw new Error('Proses melebihi batas waktu server (504). Coba foto yang lebih kecil.');
              if (res.status === 413) throw new Error('Ukuran gambar terlalu besar (413).');
              throw new Error(`Respons server tidak valid (HTTP ${res.status})`);
            }
            if (!res.ok || !json.success) {
              throw new Error(json.error || `HTTP ${res.status}`);
            }
            resultData = json.data;
          }

          const outSrc =
            (resultData?.outputDataUrl && /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(resultData.outputDataUrl)
              ? resultData.outputDataUrl
              : null) ||
            (Array.isArray(resultData?.outputUrls) && isSafeHttpUrl(resultData.outputUrls[0])
              ? resultData.outputUrls[0]
              : null);

          if (!outSrc) {
            throw new Error('Format output gambar tidak valid');
          }

          $('fsResultImg').src = outSrc;
          $('fsDownloadLink').href = outSrc;
          $('fsElapsedTag').textContent = `${((resultData.elapsedMs || 0) / 1000).toFixed(1)}s`;
          $('fsResultBox').classList.remove('hidden');
          showToast('Face Swap selesai!');
        } catch (err) {
          $('fsErrorBox').textContent = err.message || 'Face swap gagal diproses.';
          $('fsErrorBox').classList.remove('hidden');
        } finally {
          clearInterval(timer);
          $('fsLoadingBox').classList.add('hidden');
          $('fsSubmitBtn').disabled = false;
        }
      });

      renderHistory();
    })();

      // ============================================================
      // THEME TOGGLE (LIGHT / DARK) & LANGUAGE SWITCHER (ID / EN)
    (() => {
      const $el = (id) => document.getElementById(id);
      // ============================================================
      const I18N = {
        id: {
          nav_security: 'Keamanan',
          nav_dev: 'Developer',
          dev_badge: 'ABOUT DEVELOPER',
          dev_desc: 'Developer & maintainer AmbaDer (ambader.web.id). Terhubung lewat portofolio dan media sosial resmi di bawah.',
          dev_portfolio: 'Portofolio',
          nav_history: 'Riwayat',
          hero_line1: 'UNDUH MEDIA',
          hero_line2: 'TANPA AMPUN.',
          hero_desc: 'Satu tautan untuk TikTok, Instagram, X, YouTube, Facebook, Spotify, dan SoundCloud. Diproses via server privat dengan enkripsi stream agar cepat, bersih, dan bebas iklan pop-up.',
          stat_quality: 'Kualitas',
          stat_encryption: 'Enkripsi',
          menu_title: 'PILIH FITUR UTILITAS',
          btn_close: '✕ TUTUP',
          btn_back: 'Kembali',
          url_placeholder: 'Tempel tautan TikTok, IG, X, YouTube, Spotify, atau SoundCloud...',
          extract_btn: 'EKSTRAK MEDIA SEKARANG',
          quick_test: 'Uji Cepat (Contoh Tautan):',
          choose_quality: 'Pilih Kualitas & Format:',
          download_now: 'UNDUH FILE SEKARANG',
          copy_link: 'SALIN LINK',
          platforms_title: 'Semua Sumber dalam Satu Mesin.',
          menu_dokter_title: 'Cek Dokter',
          menu_dokter_desc: 'KKI (Captcha Manual) + Profil SATUSEHAT SDMK',
          dokter_step1: '1. Cari Dokter di KKI (Isi Captcha Manual)',
          dokter_profesi: 'Profesi',
          dokter_name: 'Nama Dokter',
          dokter_name_ph: 'Contoh: Budi Santoso',
          dokter_captcha_label: 'Kode Captcha',
          dokter_captcha_ph: 'Ketik karakter captcha',
          dokter_search_btn: 'CARI DOKTER DI KKI',
          dokter_results_title: 'Hasil Pencarian KKI',
          dokter_detail_btn: 'AMBIL DETAIL DOKTER KKI',
          dokter_satusehat_btn: 'CEK PROFIL SATUSEHAT SDMK',
          dokter_direct_str: 'Atau Cek Langsung SATUSEHAT (By No. STR)',
          dokter_str_ph: 'Masukkan Nomor STR (tanpa captcha)',
          dokter_check_str: 'Cek STR',
          dokter_photo_hint: 'Klik foto untuk lihat penuh',
          menu_stalk_title: 'Profile Stalk',
          menu_stalk_desc: 'Roblox, GitHub, Pinterest, FF & lainnya',
          menu_tv_title: 'Template Viral',
          menu_tv_desc: 'Cari, preview & resolve link template edit video',
          stalk_platform: 'Platform',
          stalk_query: 'Username / UID',
          stalk_query_ph: 'Contoh: Linkmon99',
          stalk_submit_btn: 'CEK PROFIL SEKARANG',
          theme_dark: 'Gelap',
          theme_light: 'Terang',
        },
        en: {
          nav_security: 'Security',
          nav_dev: 'Developer',
          dev_badge: 'ABOUT DEVELOPER',
          dev_desc: 'Developer & maintainer of AmbaDer (ambader.web.id). Connect via the portfolio and official socials below.',
          dev_portfolio: 'Portfolio',
          nav_history: 'History',
          hero_line1: 'DOWNLOAD MEDIA',
          hero_line2: 'NO MERCY.',
          hero_desc: 'One link for TikTok, Instagram, X, YouTube, Facebook, Spotify, and SoundCloud. Processed through a private server with encrypted stream proxy so downloads stay fast, clean, and ad-free.',
          stat_quality: 'Quality',
          stat_encryption: 'Encryption',
          menu_title: 'CHOOSE UTILITY',
          btn_close: '✕ CLOSE',
          btn_back: 'Back',
          url_placeholder: 'Paste a TikTok, IG, X, YouTube, Spotify, or SoundCloud link...',
          extract_btn: 'EXTRACT MEDIA NOW',
          quick_test: 'Quick Test (Sample Links):',
          choose_quality: 'Choose Quality & Format:',
          download_now: 'DOWNLOAD FILE NOW',
          copy_link: 'COPY LINK',
          platforms_title: 'Every Source in One Engine.',
          menu_dokter_title: 'Doctor Lookup',
          menu_dokter_desc: 'KKI (Manual Captcha) + SATUSEHAT SDMK Profile',
          dokter_step1: '1. Search Doctor on KKI (Manual Captcha)',
          dokter_profesi: 'Profession',
          dokter_name: 'Doctor Name',
          dokter_name_ph: 'Example: Budi Santoso',
          dokter_captcha_label: 'Captcha Code',
          dokter_captcha_ph: 'Type captcha characters',
          dokter_search_btn: 'SEARCH DOCTOR ON KKI',
          dokter_results_title: 'KKI Search Results',
          dokter_detail_btn: 'FETCH KKI DOCTOR DETAIL',
          dokter_satusehat_btn: 'CHECK SATUSEHAT SDMK PROFILE',
          dokter_direct_str: 'Or Check SATUSEHAT Directly (By STR No.)',
          dokter_str_ph: 'Enter STR Number (no captcha)',
          dokter_check_str: 'Check STR',
          dokter_photo_hint: 'Click photo to view full size',
          menu_stalk_title: 'Profile Stalk',
          menu_stalk_desc: 'Roblox, GitHub, Pinterest, FF & more',
          menu_tv_title: 'Template Viral',
          menu_tv_desc: 'Browse, preview & resolve viral video templates',
          stalk_platform: 'Platform',
          stalk_query: 'Username / UID',
          stalk_query_ph: 'Example: Linkmon99',
          stalk_submit_btn: 'CHECK PROFILE NOW',
          theme_dark: 'Dark',
          theme_light: 'Light',
        },
      };

      function getSavedLang() {
        try {
          return localStorage.getItem('ambader_lang') === 'en' ? 'en' : 'id';
        } catch (_) {
          return 'id';
        }
      }

      function getSavedTheme() {
        try {
          return localStorage.getItem('ambader_theme') === 'dark' ? 'dark' : 'light';
        } catch (_) {
          return 'light';
        }
      }

      function applyTheme(theme) {
        const isDark = theme === 'dark';
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        const lang = getSavedLang();
        const dict = I18N[lang] || I18N.id;
        const themeLabel = $el('themeLabel');
        if (themeLabel) themeLabel.textContent = isDark ? dict.theme_light : dict.theme_dark;
        const wrap = $el('themeIconWrap');
        if (wrap) {
          wrap.textContent = '';
          const iconEl = document.createElement('i');
          iconEl.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
          iconEl.className = 'w-4 h-4';
          wrap.appendChild(iconEl);
        }
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
          window.lucide.createIcons();
        }
        try { localStorage.setItem('ambader_theme', isDark ? 'dark' : 'light'); } catch (_) {}
      }

      function applyLang(lang) {
        const code = lang === 'en' ? 'en' : 'id';
        const dict = I18N[code];
        document.documentElement.setAttribute('lang', code);
        const langBtn = $el('langToggleBtn');
        if (langBtn) langBtn.textContent = code.toUpperCase();

        document.querySelectorAll('[data-i18n]').forEach((el) => {
          const key = el.getAttribute('data-i18n');
          if (dict[key]) el.textContent = dict[key];
        });

        document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
          const key = el.getAttribute('data-i18n-placeholder');
          if (dict[key]) el.setAttribute('placeholder', dict[key]);
        });

        try { localStorage.setItem('ambader_lang', code); } catch (_) {}
        applyTheme(getSavedTheme());
      }

      if ($el('themeToggleBtn')) {
        $el('themeToggleBtn').addEventListener('click', () => {
          const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
          applyTheme(next);
        });
      }

      if ($el('langToggleBtn')) {
        $el('langToggleBtn').addEventListener('click', () => {
          const next = getSavedLang() === 'en' ? 'id' : 'en';
          applyLang(next);
        });
      }

      applyLang(getSavedLang());
      // ============================================================
      // EXTRA TOOLS (Alight Motion, APK, Apple Music, Douyin)
      // ============================================================
      (function initExtraTools() {
        const $ = (id) => document.getElementById(id);
        const tabs = {
          alightmotion: {
            label: 'Link Alight Motion',
            placeholder: 'https://alight.link/...',
            btn: 'Ambil Preset',
            mode: 'alightmotion',
          },
          apk: {
            label: 'Nama App / Package ID / Link Play Store',
            placeholder: 'whatsapp atau com.whatsapp',
            btn: 'Cari APK',
            mode: 'apk',
          },
          apple: {
            label: 'Judul Lagu atau Link Apple Music',
            placeholder: 'menuju senja atau https://music.apple.com/...',
            btn: 'Cari Lagu',
            mode: 'apple_search',
          },
          douyin: {
            label: 'Link Douyin (TikTok China)',
            placeholder: 'https://v.douyin.com/...',
            btn: 'Ambil Media',
            mode: 'douyin',
          },
        };

        let activeTab = 'alightmotion';
        const inputEl = $('extraInput');
        const labelEl = $('extraInputLabel');
        const submitBtn = $('extraSubmitBtn');
        const secWrap = $('extraSecondaryWrap');
        const statusEl = $('extraStatus');
        const resultEl = $('extraResult');
        let previewAudio = null;
        let previewActiveBtn = null;
        let previewActiveKey = null;
        const fullAudioCache = new Map();

        function withInline(url) {
          if (!url || typeof url !== 'string') return url;
          if (url.includes('/api/v1/stream?') && !url.includes('inline=')) {
            return `${url}&inline=1`;
          }
          return url;
        }

        function stopPreview() {
          if (previewAudio) {
            try { previewAudio.pause(); } catch (_) {}
            previewAudio.src = '';
            previewAudio = null;
          }
          if (previewActiveBtn) {
            previewActiveBtn.disabled = false;
            previewActiveBtn.textContent = 'Play';
            previewActiveBtn.classList.remove('bg-[#FF4D00]', 'text-white');
            previewActiveBtn.classList.add('bg-[#FFE600]', 'text-[#0D0D0D]');
          }
          previewActiveBtn = null;
          previewActiveKey = null;
        }

        function startAudio(playUrl, key, btn) {
          const audio = new Audio();
          audio.preload = 'auto';
          audio.src = withInline(playUrl);
          previewAudio = audio;
          previewActiveBtn = btn;
          previewActiveKey = key;
          btn.disabled = false;
          btn.textContent = 'Stop';
          btn.classList.remove('bg-[#FFE600]', 'text-[#0D0D0D]');
          btn.classList.add('bg-[#FF4D00]', 'text-white');
          audio.addEventListener('ended', () => {
            if (previewAudio === audio) stopPreview();
          });
          audio.addEventListener('error', () => {
            if (previewAudio === audio) {
              stopPreview();
              setStatus('Audio gagal diputar.', true);
            }
          });
          audio.play().catch(() => {
            if (previewAudio === audio) {
              stopPreview();
              setStatus('Browser memblokir pemutaran audio.', true);
            }
          });
        }

        async function toggleFullPlay(item, btn) {
          const key = item.url || `${item.title} ${item.artist}`;
          if (previewActiveKey === key && previewAudio) {
            stopPreview();
            return;
          }
          stopPreview();
          previewActiveKey = key;
          previewActiveBtn = btn;
          btn.disabled = true;
          btn.textContent = '...';

          let audioUrl = fullAudioCache.get(key) || null;
          if (!audioUrl) {
            try {
              const res = await fetch('/api/extra', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode: 'apple_download', query: key }),
              });
              const json = await res.json().catch(() => ({}));
              if (res.ok && json?.success && json.data?.audioUrl) {
                audioUrl = json.data.audioUrl;
                fullAudioCache.set(key, audioUrl);
              }
            } catch (_) {}
          }

          // Ignore if user clicked another song while loading
          if (previewActiveBtn !== btn || previewActiveKey !== key) return;

          if (!audioUrl) {
            if (item.previewUrl) {
              setStatus('Server lagu penuh sedang sibuk — memutar preview 30 detik.', false);
              startAudio(item.previewUrl, key, btn);
              return;
            }
            stopPreview();
            setStatus('Gagal memuat lagu penuh.', true);
            return;
          }
          statusEl.classList.add('hidden');
          startAudio(audioUrl, key, btn);
        }

        function setStatus(msg, isErr) {
          statusEl.textContent = msg;
          statusEl.classList.remove('hidden', 'bg-red-100', 'bg-[#FFFDF0]', 'bg-emerald-100');
          statusEl.classList.add(isErr ? 'bg-red-100' : 'bg-[#FFFDF0]');
        }

        function clearEl(el) {
          while (el.firstChild) el.removeChild(el.firstChild);
        }

        function makeEl(tag, cls, text) {
          const el = document.createElement(tag);
          if (cls) el.className = cls;
          if (text !== undefined && text !== null) el.textContent = String(text);
          return el;
        }

        function makeDownloadLink(href, label, bgClass) {
          const a = makeEl(
            'a',
            `brutal-btn ${bgClass || 'bg-[#FFE600]'} hover:bg-[#0D0D0D] hover:text-white px-3.5 py-2 text-xs font-mono-tech font-bold uppercase inline-flex items-center gap-1.5`,
            label
          );
          a.href = href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          return a;
        }

        function selectTab(name) {
          activeTab = tabs[name] ? name : 'alightmotion';
          const cfg = tabs[activeTab];
          labelEl.textContent = cfg.label;
          inputEl.placeholder = cfg.placeholder;
          submitBtn.textContent = cfg.btn;
          secWrap.classList.toggle('hidden', activeTab !== 'apple');
          stopPreview();
          statusEl.classList.add('hidden');
          resultEl.classList.add('hidden');
          clearEl(resultEl);

          document.querySelectorAll('.extra-tab-btn').forEach((b) => {
            const on = b.dataset.extraTab === activeTab;
            b.classList.toggle('bg-[#FFE600]', on);
            b.classList.toggle('bg-white', !on);
          });
        }

        document.querySelectorAll('.extra-tab-btn').forEach((btn) => {
          btn.addEventListener('click', () => selectTab(btn.dataset.extraTab));
        });

        async function runExtra(mode, overrideQuery) {
          const query = String(overrideQuery !== undefined ? overrideQuery : inputEl.value || '').trim();
          if (!query) {
            setStatus('Isi input/link terlebih dahulu.', true);
            return;
          }
          setStatus('Memproses permintaan...', false);
          resultEl.classList.add('hidden');
          clearEl(resultEl);
          submitBtn.disabled = true;

          try {
            const res = await fetch('/api/extra', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ mode, query }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.success) {
              throw new Error(json.error || `Gagal (HTTP ${res.status})`);
            }

            const d = json.data || {};
            statusEl.classList.add('hidden');
            resultEl.classList.remove('hidden');

            if (mode === 'alightmotion') {
              const card = makeEl('div', 'bg-white border-[3px] border-[#0D0D0D] p-4 space-y-3');
              card.appendChild(makeEl('div', 'font-bold text-sm uppercase', d.title || 'Alight Motion Preset'));
              card.appendChild(makeEl('div', 'font-mono-tech text-[11px] text-neutral-600', d.filename || 'preset.zip'));
              if (d.downloadUrl) card.appendChild(makeDownloadLink(d.downloadUrl, 'Download Preset (.ZIP)'));
              resultEl.appendChild(card);
            } else if (mode === 'apk') {
              const card = makeEl('div', 'bg-white border-[3px] border-[#0D0D0D] p-4 space-y-3');
              const top = makeEl('div', 'flex items-center gap-3');
              if (d.iconUrl) {
                const img = document.createElement('img');
                img.src = d.iconUrl;
                img.alt = d.title || 'APK icon';
                img.className = 'w-14 h-14 border-2 border-[#0D0D0D] object-cover bg-[#F4F1EA] shrink-0';
                top.appendChild(img);
              }
              const meta = makeEl('div', 'min-w-0');
              meta.appendChild(makeEl('div', 'font-bold text-sm uppercase truncate', d.title || d.package));
              meta.appendChild(makeEl('div', 'font-mono-tech text-[11px] text-neutral-600 truncate', `${d.package} • v${d.version} (${d.sizeFormatted})`));
              top.appendChild(meta);
              card.appendChild(top);

              const grid = makeEl('div', 'grid grid-cols-2 gap-1.5 font-mono-tech text-[11px]');
              [
                ['Developer', d.developer],
                ['Rating', d.rating],
                ['Unduhan', d.installs],
                ['Min SDK', d.minSdk],
                ['Keamanan', d.security],
                ['Update', d.updated],
              ].forEach(([k, v]) => {
                const cell = makeEl('div', 'bg-[#F4F1EA] border border-[#0D0D0D] px-2 py-1 truncate');
                cell.textContent = `${k}: ${v || '-'}`;
                grid.appendChild(cell);
              });
              card.appendChild(grid);

              if (d.md5 && d.md5 !== '-') {
                card.appendChild(makeEl('div', 'font-mono-tech text-[10px] text-neutral-600 break-all', `MD5: ${d.md5}`));
              }
              if (d.downloadUrl) card.appendChild(makeDownloadLink(d.downloadUrl, `Download APK (${d.sizeFormatted})`, 'bg-[#00E572]'));
              resultEl.appendChild(card);
            } else if (mode === 'apple_search') {
              const items = Array.isArray(d.items) ? d.items : [];
              if (!items.length) {
                setStatus('Lagu tidak ditemukan.', true);
                return;
              }
              items.forEach((it) => {
                const row = makeEl('div', 'bg-white border-2 border-[#0D0D0D] p-2.5 flex items-center gap-3');
                if (it.thumbUrl) {
                  const img = document.createElement('img');
                  img.src = it.thumbUrl;
                  img.alt = it.title || 'Cover';
                  img.className = 'w-12 h-12 border-2 border-[#0D0D0D] object-cover shrink-0';
                  row.appendChild(img);
                }
                const info = makeEl('div', 'min-w-0 flex-1');
                info.appendChild(makeEl('div', 'font-bold text-xs truncate', it.title));
                info.appendChild(makeEl('div', 'font-mono-tech text-[10px] text-neutral-600 truncate', `${it.artist} • ${it.album} • ${it.duration}`));
                row.appendChild(info);
                const actions = makeEl('div', 'flex items-center gap-1.5 shrink-0');
                const playBtn = makeEl('button', 'brutal-btn bg-[#FFE600] text-[#0D0D0D] hover:bg-[#0D0D0D] hover:text-white px-2.5 py-1.5 text-[10px] font-mono-tech font-bold uppercase shrink-0', 'Play');
                playBtn.type = 'button';
                playBtn.addEventListener('click', () => toggleFullPlay(it, playBtn));
                actions.appendChild(playBtn);
                const dlBtn = makeEl('button', 'brutal-btn bg-[#00E572] hover:bg-[#0D0D0D] hover:text-white px-2.5 py-1.5 text-[10px] font-mono-tech font-bold uppercase shrink-0', 'Unduh');
                dlBtn.type = 'button';
                dlBtn.addEventListener('click', () => {
                  stopPreview();
                  inputEl.value = it.url || `${it.title} ${it.artist}`;
                  runExtra('apple_download', it.url || `${it.title} ${it.artist}`);
                });
                actions.appendChild(dlBtn);
                row.appendChild(actions);
                resultEl.appendChild(row);
              });
            } else if (mode === 'apple_download') {
              const card = makeEl('div', 'bg-white border-[3px] border-[#0D0D0D] p-4 space-y-3');
              const top = makeEl('div', 'flex items-center gap-3');
              if (d.coverUrl) {
                const img = document.createElement('img');
                img.src = d.coverUrl;
                img.alt = d.title || 'Cover';
                img.className = 'w-16 h-16 border-2 border-[#0D0D0D] object-cover shrink-0';
                top.appendChild(img);
              }
              const meta = makeEl('div', 'min-w-0');
              meta.appendChild(makeEl('div', 'font-bold text-sm truncate', d.title));
              meta.appendChild(makeEl('div', 'font-mono-tech text-[11px] text-neutral-600 truncate', `${d.artist} • ${d.album} • ${d.duration}`));
              top.appendChild(meta);
              card.appendChild(top);
              if (d.audioUrl) {
                const audio = document.createElement('audio');
                audio.controls = true;
                audio.preload = 'auto';
                audio.src = withInline(d.audioUrl);
                audio.className = 'w-full';
                card.appendChild(audio);
                card.appendChild(makeDownloadLink(d.audioUrl, `Download ${(d.ext || 'mp3').toUpperCase()}`, 'bg-[#00E572]'));
              }
              resultEl.appendChild(card);
            } else if (mode === 'douyin') {
              const card = makeEl('div', 'bg-white border-[3px] border-[#0D0D0D] p-4 space-y-3');
              card.appendChild(makeEl('div', 'font-bold text-sm', d.title || 'Douyin Media'));
              if (d.videoUrl) {
                const video = document.createElement('video');
                video.controls = true;
                video.playsInline = true;
                video.preload = 'auto';
                video.src = withInline(d.videoUrl);
                video.className = 'w-full max-h-80 bg-black border-2 border-[#0D0D0D]';
                card.appendChild(video);
              }
              const actions = makeEl('div', 'flex flex-wrap gap-2');
              if (d.videoUrl) actions.appendChild(makeDownloadLink(d.videoUrl, 'Download Video (MP4)', 'bg-[#FFE600]'));
              if (d.audioUrl) actions.appendChild(makeDownloadLink(d.audioUrl, 'Download Audio (MP3)', 'bg-[#00E572]'));
              card.appendChild(actions);
              resultEl.appendChild(card);
            }
          } catch (err) {
            setStatus(err.message || 'Terjadi kesalahan.', true);
          } finally {
            submitBtn.disabled = false;
          }
        }

        submitBtn.addEventListener('click', () => {
          const cfg = tabs[activeTab];
          const val = inputEl.value.trim();
          const mode =
            activeTab === 'apple' && /^https?:\/\/music\.apple\.com\//i.test(val)
              ? 'apple_download'
              : cfg.mode;
          runExtra(mode);
        });
        $('extraAppleSearchBtn').addEventListener('click', () => runExtra('apple_search'));
        $('extraAppleDlBtn').addEventListener('click', () => runExtra('apple_download'));
        inputEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submitBtn.click();
          }
        });
      })();

    })();
