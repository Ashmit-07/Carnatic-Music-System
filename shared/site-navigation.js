import { CARNATIC_RAGAS } from "./carnatic-data.js";

const navigationStyles = `
.sruthi-nav-toggle { display: none; }
header .sruthi-search-container { position: relative; flex: 0 1 192px; }
header .sruthi-search-input { width: 100%; padding-right: 36px; }
.sruthi-raga-results {
    position: absolute;
    top: calc(100% + 10px);
    left: 0;
    right: 0;
    z-index: 1100;
    max-height: min(60vh, 360px);
    overflow-y: auto;
    padding: 6px;
    border-radius: 14px;
    background: #fff8f5;
    box-shadow: 8px 8px 18px rgba(80, 57, 25, .2), -5px -5px 14px #fff;
}
.sruthi-raga-option {
    display: block;
    width: 100%;
    padding: 10px 12px;
    border: 0;
    border-radius: 9px;
    background: transparent;
    color: #4e4639;
    text-align: left;
    cursor: pointer;
}
.sruthi-raga-option[aria-selected="true"],
.sruthi-raga-option:hover { background: #fcebe1; color: #775a19; }
.sruthi-raga-name { display: block; font-weight: 600; }
.sruthi-raga-tag {
    display: inline-block;
    margin-top: 4px;
    padding: 2px 7px;
    border-radius: 999px;
    background: #fcebe1;
    color: #775a19;
    font-size: 10px;
    font-weight: 600;
}
.sruthi-raga-arohana { display: block; margin-top: 3px; font-size: 12px; }
.sruthi-raga-empty { margin: 0; padding: 12px; color: #4e4639; font-size: 14px; }
.sruthi-footer-action { border: 0; padding: 0; background: none; color: inherit; font: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.sruthi-footer-action:hover, .sruthi-footer-action:focus-visible { color: #775a19; }
.sruthi-footer-icon { display: inline-flex; color: inherit; }
.sruthi-footer-icon:hover, .sruthi-footer-icon:focus-visible { color: #775a19; }
.sruthi-footer-status { min-height: 1.2em; color: #775a19; }
dialog.sruthi-legal-dialog {
    width: min(560px, calc(100% - 32px));
    max-height: 80vh;
    padding: 24px;
    border: 0;
    border-radius: 18px;
    background: #fff8f5;
    color: #221a14;
    box-shadow: 12px 12px 28px rgba(80, 57, 25, .25);
}
dialog.sruthi-legal-dialog::backdrop { background: rgba(34, 26, 20, .45); }
.sruthi-legal-close { margin-top: 16px; padding: 8px 16px; border: 0; border-radius: 999px; background: #fcebe1; color: #775a19; font: inherit; cursor: pointer; }
@media (max-width: 640px) {
    header .sruthi-header-inner { padding-left: 12px; padding-right: 12px; }
    header .sruthi-search-container { flex-basis: 118px; }
    header .sruthi-search-input { min-width: 0; padding: 8px 30px 8px 12px; font-size: 13px; }
    header .sruthi-nav-toggle { width: 36px; height: 36px; }
}
@media (max-width: 1023px) {
    header .sruthi-header-inner { position: relative; }
    header .sruthi-nav-toggle {
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        margin-left: auto;
        border: 0;
        border-radius: 50%;
        background: #fff8f5;
        color: #775a19;
        box-shadow: 4px 4px 8px #d1cdc1, -4px -4px 8px #fff;
        cursor: pointer;
    }
    header nav.sruthi-responsive-nav {
        position: absolute !important;
        top: calc(100% + 8px);
        right: 12px;
        z-index: 1000;
        display: none !important;
        min-width: 190px;
        max-height: 70vh;
        overflow: auto;
        flex-direction: column !important;
        align-items: stretch !important;
        gap: 4px !important;
        padding: 8px;
        border-radius: 12px;
        background: #fff8f5;
        box-shadow: 8px 8px 18px rgba(80, 57, 25, .2), -5px -5px 14px #fff;
    }
    header nav.sruthi-responsive-nav.is-open { display: flex !important; }
    header nav.sruthi-responsive-nav a {
        display: block;
        min-height: 38px;
        padding: 10px 12px;
        border-radius: 8px;
        color: #4e4639;
        text-decoration: none;
    }
    header nav.sruthi-responsive-nav a:hover,
    header nav.sruthi-responsive-nav a[aria-current="page"] {
        background: #fcebe1;
        color: #775a19;
    }
}
`;

const style = document.createElement("style");
style.textContent = navigationStyles;
document.head.appendChild(style);

function setupRagaSearch() {
    document.querySelectorAll('input[placeholder="Search ragas..."]').forEach((input, index) => {
        const container = input.parentElement;
        if (!container) return;
        container.classList.remove("hidden", "md:block");
        container.classList.add("sruthi-search-container");
        input.classList.add("sruthi-search-input");
        input.setAttribute("role", "combobox");
        input.setAttribute("aria-autocomplete", "list");
        input.setAttribute("aria-haspopup", "listbox");
        input.setAttribute("aria-expanded", "false");
        input.setAttribute("aria-label", "Search ragas");
        const listId = `sruthi-raga-results-${index + 1}`;
        input.setAttribute("aria-controls", listId);

        const results = document.createElement("div");
        results.id = listId;
        results.className = "sruthi-raga-results";
        results.setAttribute("role", "listbox");
        results.setAttribute("aria-label", "Matching ragas");
        results.hidden = true;
        container.appendChild(results);

        let matches = [];
        let activeIndex = -1;

        const close = () => {
            results.hidden = true;
            input.setAttribute("aria-expanded", "false");
            input.removeAttribute("aria-activedescendant");
            activeIndex = -1;
        };
        const setActive = index => {
            activeIndex = index;
            [...results.querySelectorAll('[role="option"]')].forEach((option, optionIndex) => {
                option.setAttribute("aria-selected", String(optionIndex === activeIndex));
            });
            const active = results.querySelectorAll('[role="option"]')[activeIndex];
            if (active) {
                input.setAttribute("aria-activedescendant", active.id);
                active.scrollIntoView({ block: "nearest" });
            } else {
                input.removeAttribute("aria-activedescendant");
            }
        };
        const selectRaga = raga => {
            const destination = new URL("../compose_sruthi/code.html", window.location.href);
            destination.searchParams.set("raga", raga.id);
            window.location.assign(destination.href);
        };
        const render = () => {
            const query = input.value.trim().toLocaleLowerCase();
            results.replaceChildren();
            input.removeAttribute("aria-activedescendant");
            activeIndex = -1;
            if (!query) {
                matches = [];
                close();
                return;
            }
            matches = CARNATIC_RAGAS.filter(raga => {
                const arohana = raga.arohana.map(note => note.swara).join(" ");
                return `${raga.name} ${raga.id} ${arohana} ${raga.tradition} ${raga.category}`.toLocaleLowerCase().includes(query);
            });
            results.hidden = false;
            input.setAttribute("aria-expanded", "true");
            if (!matches.length) {
                const empty = document.createElement("p");
                empty.className = "sruthi-raga-empty";
                empty.setAttribute("role", "status");
                empty.textContent = "No matching ragas";
                results.appendChild(empty);
                return;
            }
            matches.forEach((raga, matchIndex) => {
                const option = document.createElement("div");
                option.id = `${listId}-option-${matchIndex + 1}`;
                option.className = "sruthi-raga-option";
                option.setAttribute("role", "option");
                option.setAttribute("aria-selected", "false");
                const name = document.createElement("span");
                name.className = "sruthi-raga-name";
                name.textContent = raga.name;
                const tag = document.createElement("span");
                tag.className = "sruthi-raga-tag";
                tag.textContent = `${raga.tradition} · ${raga.category}`;
                const arohana = document.createElement("span");
                arohana.className = "sruthi-raga-arohana";
                arohana.textContent = `Arohana: ${raga.arohana.map(note => note.swara).join(" · ")}`;
                option.append(name, tag, arohana);
                option.addEventListener("pointermove", () => setActive(matchIndex));
                option.addEventListener("click", () => selectRaga(raga));
                results.appendChild(option);
            });
        };

        input.addEventListener("input", render);
        input.addEventListener("keydown", event => {
            if (event.key === "ArrowDown" && matches.length) {
                event.preventDefault();
                if (results.hidden) render();
                setActive(activeIndex < matches.length - 1 ? activeIndex + 1 : 0);
            } else if (event.key === "ArrowUp" && matches.length) {
                event.preventDefault();
                setActive(activeIndex > 0 ? activeIndex - 1 : matches.length - 1);
            } else if (event.key === "Enter" && !results.hidden && matches.length) {
                event.preventDefault();
                selectRaga(matches[activeIndex < 0 ? 0 : activeIndex]);
            } else if (event.key === "Escape" && !results.hidden) {
                event.preventDefault();
                event.stopPropagation();
                close();
            }
        });
        document.addEventListener("pointerdown", event => {
            if (!container.contains(event.target)) close();
        });
    });
}

function setupFooter() {
    const footer = document.querySelector("footer");
    if (!footer) return;

    const iconRow = footer.querySelector(".flex.gap-lg");
    const iconLinks = [
        { href: "../instruments_sruthi/code.html", label: "Instruments", title: "Explore instruments" },
        { href: "../learn_sruthi/code.html", label: "Learn", title: "Explore lessons" }
    ];
    iconRow?.querySelectorAll(":scope > span").forEach((icon, index) => {
        if (index < iconLinks.length) {
            const link = document.createElement("a");
            link.className = "sruthi-footer-icon";
            link.href = iconLinks[index].href;
            link.setAttribute("aria-label", iconLinks[index].label);
            link.title = iconLinks[index].title;
            link.append(...icon.childNodes);
            icon.replaceWith(link);
        } else {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "sruthi-footer-icon sruthi-share-button";
            button.setAttribute("aria-label", "Copy site link");
            button.title = "Copy site link";
            button.append(...icon.childNodes);
            icon.replaceWith(button);
        }
    });

    const footerLinks = footer.querySelector(".border-t");
    const legalContent = {
        "Privacy Policy": {
            heading: "Privacy Policy",
            paragraphs: [
                "Sruthi runs in your browser and does not send your compositions to a server.",
                "The Compose page may save your current work in this browser's local storage so it can be restored on a later visit. You can clear it through your browser's site-data settings."
            ]
        },
        "Terms of Service": {
            heading: "Terms of Service",
            paragraphs: [
                "Sruthi is provided as an educational music-learning and composition tool.",
                "Musical information is provided for learning purposes and may not cover every tradition or interpretation. You are responsible for ensuring that any music you export or share is yours to use."
            ]
        }
    };
    let dialog = null;
    const showLegal = label => {
        if (!dialog) {
            dialog = document.createElement("dialog");
            dialog.className = "sruthi-legal-dialog";
            dialog.setAttribute("aria-labelledby", "sruthi-legal-title");
            document.body.appendChild(dialog);
            dialog.addEventListener("click", event => {
                if (event.target === dialog) dialog.close();
            });
        }
        const content = legalContent[label];
        dialog.replaceChildren();
        const heading = document.createElement("h2");
        heading.id = "sruthi-legal-title";
        heading.textContent = content.heading;
        dialog.appendChild(heading);
        content.paragraphs.forEach(text => {
            const paragraph = document.createElement("p");
            paragraph.textContent = text;
            dialog.appendChild(paragraph);
        });
        const closeButton = document.createElement("button");
        closeButton.type = "button";
        closeButton.className = "sruthi-legal-close";
        closeButton.textContent = "Close";
        closeButton.addEventListener("click", () => dialog.close());
        dialog.appendChild(closeButton);
        dialog.showModal();
        closeButton.focus();
    };

    footerLinks?.querySelectorAll(":scope > span").forEach(span => {
        const label = span.textContent.trim();
        if (legalContent[label]) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "sruthi-footer-action";
            button.textContent = label;
            button.addEventListener("click", () => showLegal(label));
            span.replaceWith(button);
        } else if (label === "Support") {
            const link = document.createElement("a");
            link.className = "sruthi-footer-action";
            link.href = "https://github.com/Ashmit-07/Carnatic-Music-System/issues";
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = label;
            span.replaceWith(link);
        } else if (label.startsWith("©")) {
            span.textContent = label.replace(/©\s*\d{4}/, `© ${new Date().getFullYear()}`);
        }
    });

    const shareButton = footer.querySelector(".sruthi-share-button");
    if (shareButton) {
        const status = document.createElement("span");
        status.className = "sruthi-footer-status";
        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");
        shareButton.after(status);
        shareButton.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText("https://github.com/Ashmit-07/Carnatic-Music-System");
                status.textContent = "Link copied";
            } catch {
                status.textContent = "Could not copy link; copy it from the address bar.";
            }
        });
    }
}

document.querySelectorAll("header nav").forEach((navigation, index) => {
    const headerInner = navigation.parentElement;
    if (!headerInner) return;

    headerInner.classList.add("sruthi-header-inner");
    navigation.classList.add("sruthi-responsive-nav");
    navigation.id ||= `sruthi-site-nav-${index + 1}`;
    navigation.setAttribute("aria-label", navigation.getAttribute("aria-label") || "Main navigation");

    let toggle = headerInner.querySelector(".sruthi-nav-toggle");
    if (!toggle) {
        toggle = document.createElement("button");
        toggle.className = "sruthi-nav-toggle";
        toggle.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">menu</span>';
        headerInner.insertBefore(toggle, navigation);
    }
    toggle.type = "button";
    toggle.setAttribute("aria-controls", navigation.id);
    if (!toggle.hasAttribute("aria-expanded")) toggle.setAttribute("aria-expanded", "false");
    if (!toggle.hasAttribute("aria-label")) toggle.setAttribute("aria-label", "Open navigation");
    if (toggle.dataset.sruthiNavigationReady === "true") return;
    toggle.dataset.sruthiNavigationReady = "true";

    const closeNavigation = () => {
        navigation.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Open navigation");
        toggle.querySelector(".material-symbols-outlined").textContent = "menu";
    };

    toggle.addEventListener("click", () => {
        const isOpen = toggle.getAttribute("aria-expanded") !== "true";
        navigation.classList.toggle("is-open", isOpen);
        toggle.setAttribute("aria-expanded", String(isOpen));
        toggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
        toggle.querySelector(".material-symbols-outlined").textContent = isOpen ? "close" : "menu";
    });

    document.addEventListener("pointerdown", event => {
        if (!headerInner.contains(event.target)) closeNavigation();
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && navigation.classList.contains("is-open")) {
            closeNavigation();
            toggle.focus();
        }
    });
    window.matchMedia("(min-width: 1024px)").addEventListener("change", closeNavigation);
});

setupRagaSearch();
setupFooter();