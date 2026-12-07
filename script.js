/* =====================================================
   HORIZON IT
   JavaScript principal
   =====================================================

   SOMMAIRE :
   -----------------------------------------------------
   01. Mode clair / sombre
   02. Menu mobile
   03. Retour en haut
   04. Animations au scroll
   05. Formulaire de contact
   06. Avis clients
   07. Sécurité HTML
   ===================================================== */


document.addEventListener("DOMContentLoaded", () => {


    /* =================================================
       00. TRANSITION ENTRE LES UNIVERS DU SITE
       ================================================= */

    const pageTransition =
        document.getElementById("page-transition");


    if (pageTransition) {

        requestAnimationFrame(() => {
            pageTransition.classList.remove("is-visible");
        });


        document
            .querySelectorAll("a[data-page-transition]")
            .forEach(link => {

                link.addEventListener("click", event => {

                    if (
                        event.defaultPrevented ||
                        event.button !== 0 ||
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey
                    ) {
                        return;
                    }


                    const destination = new URL(
                        link.href,
                        window.location.href
                    );


                    if (
                        destination.origin !== window.location.origin ||
                        destination.pathname === window.location.pathname
                    ) {
                        return;
                    }


                    event.preventDefault();
                    pageTransition.classList.add("is-visible");

                    window.setTimeout(() => {
                        window.location.href = destination.href;
                    }, 260);

                });

            });

    }


    /* =================================================
       00.1 ARRIVÉE SUR UNE SECTION
       ================================================= */

    const reduceMotion =
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;


    /* =================================================
       00.2 GALERIE ET AGRANDISSEMENT DES PHOTOS
       ================================================= */

    const portfolioGrid =
        document.querySelector(".portfolio-grid");

    const portfolioLightbox =
        document.getElementById("portfolio-lightbox");

    const lightboxImage =
        document.getElementById("portfolio-lightbox-image");


    function escapeHTML(value) {
        return String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }


    function openPortfolioLightbox(button) {
        if (!portfolioLightbox || !lightboxImage) return;

        lightboxImage.src = button.dataset.lightboxImage || "";
        lightboxImage.alt = button.dataset.lightboxAlt || "Photo de réalisation";

        if (typeof portfolioLightbox.showModal === "function") {
            portfolioLightbox.showModal();
        }
    }


    if (portfolioGrid) {
        portfolioGrid.addEventListener("click", event => {
            const button = event.target.closest("[data-lightbox-image]");
            if (button) openPortfolioLightbox(button);
        });

        fetch("/.netlify/functions/portfolio", {
            headers: { Accept: "application/json" },
            cache: "no-store"
        })
            .then(response => response.ok ? response.json() : null)
            .then(result => {
                if (!Array.isArray(result?.posts)) return;

                if (!result.posts.length) {
                    portfolioGrid.innerHTML = "<p class=\"portfolio-empty\">Les prochaines réalisations seront bientôt présentées ici.</p>";
                    return;
                }

                portfolioGrid.innerHTML = result.posts.map(post => {
                    const imageUrl = String(post.image_url || "");
                    if (!/^(https:\/\/|\/(?!\/))/.test(imageUrl)) return "";

                    const title = escapeHTML(post.title);
                    const category = escapeHTML(post.category);
                    const description = escapeHTML(post.description);
                    const image = escapeHTML(imageUrl);

                    return `
                        <article class="portfolio-card">
                            <button class="portfolio-image-button" type="button"
                                aria-label="Agrandir la photo : ${title}"
                                data-lightbox-image="${image}"
                                data-lightbox-alt="${title}">
                                <img src="${image}" alt="${title}" loading="lazy" decoding="async">
                            </button>
                            <div class="portfolio-content">
                                <span>${category}</span>
                                <h3>${title}</h3>
                                <p>${description}</p>
                            </div>
                        </article>
                    `;
                }).join("");

                if (!portfolioGrid.children.length) {
                    portfolioGrid.innerHTML = "<p class=\"portfolio-empty\">Les prochaines réalisations seront bientôt présentées ici.</p>";
                }
            })
            .catch(() => {
                // La carte déjà présente dans le HTML reste visible si l'API est indisponible.
            });
    }


    if (portfolioLightbox) {
        portfolioLightbox
            .querySelector("[data-lightbox-close]")
            ?.addEventListener("click", () => portfolioLightbox.close());

        portfolioLightbox.addEventListener("click", event => {
            if (event.target === portfolioLightbox) portfolioLightbox.close();
        });

        portfolioLightbox.addEventListener("close", () => {
            if (lightboxImage) {
                lightboxImage.removeAttribute("src");
                lightboxImage.alt = "";
            }
        });
    }


    function highlightSection(target) {

        if (!target || reduceMotion) {
            return;
        }


        window.setTimeout(() => {

            target.classList.remove("section-arriving");

            // Relance l'animation même si la même section est sélectionnée deux fois.
            void target.offsetWidth;

            target.classList.add("section-arriving");

            window.setTimeout(() => {
                target.classList.remove("section-arriving");
            }, 720);

        }, 260);

    }


    document
        .querySelectorAll('a[href^="#"]')
        .forEach(link => {

            link.addEventListener("click", () => {

                const targetId =
                    link.getAttribute("href")
                        .slice(1);


                if (!targetId) {
                    return;
                }


                highlightSection(
                    document.getElementById(
                        decodeURIComponent(targetId)
                    )
                );

            });

        });


    /* =================================================
       01. MODE CLAIR / SOMBRE
       ================================================= */

    const themeToggle =
        document.getElementById("theme-toggle");

    const themeIcon =
        document.querySelector(".theme-icon");


    /*
     * Récupération du thème sauvegardé.
     *
     * Si aucun thème n'a encore été choisi,
     * on utilise le thème clair par défaut.
     */

    const savedTheme =
        localStorage.getItem("horizon-theme");


    /*
     * Détection du thème du système.
     *
     * Cela permet de respecter automatiquement
     * le thème Windows/macOS si aucun choix
     * n'a encore été enregistré.
     */

    const systemPrefersDark =
        window.matchMedia &&
        window.matchMedia(
            "(prefers-color-scheme: dark)"
        ).matches;


    let currentTheme =
        savedTheme ||
        (systemPrefersDark ? "dark" : "light");


    /*
     * Fonction permettant d'appliquer le thème.
     */

    function applyTheme(theme) {

        document.documentElement.setAttribute(
            "data-theme",
            theme
        );


        /*
         * Mise à jour de l'icône.
         *
         * Mode sombre → soleil
         * Mode clair  → lune
         */

        if (themeIcon) {

            themeIcon.textContent =
                theme === "dark"
                    ? "☀"
                    : "☾";

        }


        /*
         * Accessibilité du bouton.
         */

        if (themeToggle) {

            const isDark =
                theme === "dark";


            themeToggle.setAttribute(
                "aria-label",
                isDark
                    ? "Activer le mode clair"
                    : "Activer le mode sombre"
            );


            themeToggle.setAttribute(
                "title",
                isDark
                    ? "Mode clair"
                    : "Mode sombre"
            );


            themeToggle.setAttribute(
                "aria-pressed",
                String(isDark)
            );

        }

    }


    /*
     * Application initiale du thème.
     */

    applyTheme(currentTheme);


    /*
     * Bouton mode nuit.
     */

    if (themeToggle) {

        themeToggle.addEventListener(
            "click",
            () => {

                currentTheme =
                    currentTheme === "dark"
                        ? "light"
                        : "dark";


                /*
                 * Sauvegarde du choix.
                 */

                localStorage.setItem(
                    "horizon-theme",
                    currentTheme
                );


                /*
                 * Application immédiate.
                 */

                applyTheme(currentTheme);

            }
        );

    }


    /* =================================================
       02. MENU MOBILE
       ================================================= */

    const menuButton =
        document.getElementById(
            "mobile-menu-btn"
        );


    const navMenu =
        document.getElementById(
            "nav-menu"
        );


    if (menuButton && navMenu) {

        /*
         * Ouverture / fermeture du menu.
         */

        menuButton.addEventListener(
            "click",
            () => {

                const isOpen =
                    navMenu.classList.toggle(
                        "open"
                    );


                menuButton.setAttribute(
                    "aria-expanded",
                    String(isOpen)
                );

            }
        );


        /*
         * Fermeture du menu après avoir
         * cliqué sur un lien.
         */

        navMenu
            .querySelectorAll("a")
            .forEach(link => {

                link.addEventListener(
                    "click",
                    () => {

                        navMenu.classList.remove(
                            "open"
                        );


                        menuButton.setAttribute(
                            "aria-expanded",
                            "false"
                        );

                    }
                );

            });


        /*
         * Fermeture du menu lorsqu'on clique
         * en dehors de celui-ci.
         */

        document.addEventListener(
            "click",
            (event) => {

                const clickedInsideMenu =
                    navMenu.contains(
                        event.target
                    );


                const clickedButton =
                    menuButton.contains(
                        event.target
                    );


                if (
                    !clickedInsideMenu &&
                    !clickedButton
                ) {

                    navMenu.classList.remove(
                        "open"
                    );


                    menuButton.setAttribute(
                        "aria-expanded",
                        "false"
                    );

                }

            }
        );

    }


    /* =================================================
       03. RETOUR EN HAUT
       ================================================= */

    const backToTop =
        document.getElementById(
            "back-to-top"
        );


    if (backToTop) {

        /*
         * Affichage du bouton après
         * environ 600px de scroll.
         */

        window.addEventListener(
            "scroll",
            () => {

                if (
                    window.scrollY > 600
                ) {

                    backToTop.classList.add(
                        "visible"
                    );

                } else {

                    backToTop.classList.remove(
                        "visible"
                    );

                }

            },
            {
                passive: true
            }
        );


        /*
         * Retour en haut.
         */

        backToTop.addEventListener(
            "click",
            () => {

                window.scrollTo({

                    top: 0,

                    behavior: "smooth"

                });

            }
        );

    }


    /* =================================================
       04. ANIMATIONS AU SCROLL
       ================================================= */

    const revealElements =
        document.querySelectorAll(
            `
            .problem-card,
            .service-card,
            .process-step,
            .price-card,
            .trust-point,
            .portfolio-card,
            .portfolio-placeholder,
            .contact-form-card
            `
        );


    /*
     * On vérifie si le navigateur supporte
     * IntersectionObserver et si l'utilisateur
     * n'a pas demandé de réduire les animations.
     */

    if (
        "IntersectionObserver" in window &&
        !window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches
    ) {

        revealElements.forEach(
            element => {

                element.style.opacity =
                    "0";

                element.style.transform =
                    "translateY(20px)";

                element.style.transition =
                    "opacity 600ms ease, transform 600ms ease";

            }
        );


        const observer =
            new IntersectionObserver(
                (
                    entries,
                    observer
                ) => {

                    entries.forEach(
                        entry => {

                            if (
                                !entry.isIntersecting
                            ) {

                                return;

                            }


                            entry.target.style.opacity =
                                "1";


                            entry.target.style.transform =
                                "translateY(0)";


                            observer.unobserve(
                                entry.target
                            );

                        }
                    );

                },
                {
                    threshold: 0.1
                }
            );


        revealElements.forEach(
            element =>
                observer.observe(element)
        );

    }


    /* =================================================
       05. FORMULAIRE DE CONTACT
       ================================================= */

    const contactForm =
        document.getElementById(
            "contact-form"
        );


    const formMessage =
        document.getElementById(
            "form-message"
        );


    if (contactForm) {

        contactForm.addEventListener(
            "submit",
            async event => {

                event.preventDefault();


                const submitButton =
                    contactForm.querySelector(
                        "button[type='submit']"
                    );


                /*
                 * Si aucun bouton submit n'existe,
                 * on évite une erreur JavaScript.
                 */

                if (!submitButton) {
                    return;
                }

                if (!contactForm.checkValidity()) {
                    contactForm.reportValidity();
                    return;
                }


                const originalText =
                    submitButton.innerHTML;


                const formData =
                    new FormData(
                        contactForm
                    );


                /*
                 * Protection honeypot
                 * contre certains robots.
                 */

                const honey =
                    formData.get("_honey");


                if (honey) {
                    return;
                }


                /*
                 * Préparation des données.
                 */

                const payload = {

                    name:
                        formData.get(
                            "user_name"
                        ),

                    email:
                        formData.get(
                            "user_email"
                        ),

                    phone:
                        formData.get(
                            "user_phone"
                        ),

                    service:
                        formData.get(
                            "service"
                        ),

                    message:
                        formData.get(
                            "message"
                        ),

                    turnstileToken:
                        formData.get(
                            "cf-turnstile-response"
                        ),

                    _honey:
                        honey || ""

                };


                /*
                 * Désactivation du bouton
                 * pendant l'envoi.
                 */

                submitButton.disabled =
                    true;


                submitButton.textContent =
                    "Envoi en cours...";


                /*
                 * Réinitialisation du message.
                 */

                if (formMessage) {

                    formMessage.textContent =
                        "";

                    formMessage.className =
                        "form-message";

                }


                try {

                    const response =
                        await fetch(
                            "/.netlify/functions/contact",
                            {
                                method: "POST",

                                headers: {
                                    "Content-Type":
                                        "application/json"
                                },

                                body:
                                    JSON.stringify(
                                        payload
                                    )
                            }
                        );


                    let data = {};


                    try {

                        data =
                            await response.json();

                    } catch {

                        data = {};

                    }


                    /*
                     * Gestion des erreurs HTTP.
                     */

                    if (!response.ok) {

                        throw new Error(
                            [data.error, ...(Array.isArray(data.details) ? data.details : [])]
                                .filter(Boolean)
                                .join(" — ") || "Une erreur est survenue."
                        );

                    }


                    /*
                     * Message de succès.
                     */

                    if (formMessage) {

                        formMessage.textContent =
                            "✓ Votre demande a bien été envoyée. Je reviendrai vers vous rapidement.";

                        formMessage.classList.add(
                            "success"
                        );

                    }


                    /*
                     * Nettoyage du formulaire.
                     */

                    contactForm.reset();

                    if (window.turnstile && typeof window.turnstile.reset === "function") {
                        window.turnstile.reset();
                    }


                } catch (error) {

                    if (window.turnstile && typeof window.turnstile.reset === "function") {
                        window.turnstile.reset();
                    }

                    console.error(
                        "Erreur formulaire :",
                        error
                    );


                    /*
                     * Message d'erreur.
                     */

                    if (formMessage) {

                        formMessage.textContent =
                            error.message ||
                            "Impossible d'envoyer votre demande. Vous pouvez également me contacter directement par téléphone.";

                        formMessage.classList.add(
                            "error"
                        );

                    }

                } finally {

                    /*
                     * Réactivation du bouton.
                     */

                    submitButton.disabled =
                        false;


                    submitButton.innerHTML =
                        originalText;

                }

            }
        );

    }


});
