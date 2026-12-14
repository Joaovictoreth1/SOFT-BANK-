document.addEventListener('DOMContentLoaded', () => {

    // Mouse Glow
    const glow = document.getElementById('mouseGlow');
    const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

    if (!isTouchDevice) {
        let mouseX = 0, mouseY = 0, isTracking = false;
        document.addEventListener('mousemove', (e) => {
            mouseX = e.clientX; mouseY = e.clientY;
            if (!isTracking) {
                requestAnimationFrame(() => {
                    glow.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
                    isTracking = false;
                });
                isTracking = true;
            }
        });
        document.addEventListener('mouseenter', () => glow.style.opacity = '1');
        document.addEventListener('mouseleave', () => glow.style.opacity = '0');
        setTimeout(() => { if(document.hasFocus()) glow.style.opacity = '1'; }, 1000);
    } else { glow.style.display = 'none'; }

    // Smart Nav
    let lastScrollTop = 0;
    const bottomNav = document.getElementById('bottom-nav');
    window.addEventListener('scroll', () => {
        let scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        if (scrollTop > lastScrollTop && scrollTop > 100) {
            bottomNav.classList.add('nav-hidden');
        } else {
            bottomNav.classList.remove('nav-hidden');
        }
        lastScrollTop = scrollTop <= 0 ? 0 : scrollTop;
    }, { passive: true });

    // 3D Tilt Cards
    const tiltCards = document.querySelectorAll('.tilt-card');
    tiltCards.forEach(card => {
        if(isTouchDevice) return;
        card.addEventListener('mousemove', e => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left; const y = e.clientY - rect.top;
            const centerX = rect.width / 2; const centerY = rect.height / 2;
            const rotateX = ((y - centerY) / centerY) * -8;
            const rotateY = ((x - centerX) / centerX) * 8;
            card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
        });
        card.addEventListener('mouseleave', () => {
            card.style.transform = `perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`;
        });
    });

    // Scroll Reveal
    const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
                obs.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

    // FAQ Accordion
    const faqButtons = document.querySelectorAll('.faq-btn');
    faqButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const contentId = btn.getAttribute('aria-controls');
            const content = document.getElementById(contentId);
            const icon = btn.querySelector('.faq-icon');
            const iconContainer = btn.querySelector('.faq-icon-container');
            const isExpanded = btn.getAttribute('aria-expanded') === 'true';

            faqButtons.forEach(otherBtn => {
                if (otherBtn !== btn) {
                    const otherContent = document.getElementById(otherBtn.getAttribute('aria-controls'));
                    otherBtn.setAttribute('aria-expanded', 'false');
                    otherContent.style.maxHeight = null;
                    otherContent.style.opacity = '0';
                    otherBtn.querySelector('.faq-icon').classList.replace('ph-minus', 'ph-plus');
                    otherBtn.querySelector('.faq-icon-container').classList.remove('bg-white/10');
                    otherBtn.parentElement.classList.remove('border-white/20');
                }
            });

            if (isExpanded) {
                btn.setAttribute('aria-expanded', 'false');
                content.style.maxHeight = null;
                content.style.opacity = '0';
                icon.classList.replace('ph-minus', 'ph-plus');
                iconContainer.classList.remove('bg-white/10');
                btn.parentElement.classList.remove('border-white/20');
            } else {
                btn.setAttribute('aria-expanded', 'true');
                content.style.maxHeight = content.scrollHeight + 50 + "px";
                content.style.opacity = '1';
                icon.classList.replace('ph-plus', 'ph-minus');
                iconContainer.classList.add('bg-white/10');
                btn.parentElement.classList.add('border-white/20');
            }
        });
    });
});
