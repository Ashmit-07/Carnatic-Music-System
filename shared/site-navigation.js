const navigationStyles = `
.sruthi-nav-toggle { display: none; }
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

document.querySelectorAll("header nav").forEach((navigation, index) => {
    const headerInner = navigation.parentElement;
    if (!headerInner || headerInner.querySelector(".sruthi-nav-toggle")) return;

    navigation.classList.add("sruthi-responsive-nav");
    navigation.id ||= `sruthi-site-nav-${index + 1}`;
    navigation.setAttribute("aria-label", navigation.getAttribute("aria-label") || "Main navigation");

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "sruthi-nav-toggle";
    toggle.setAttribute("aria-controls", navigation.id);
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open navigation");
    toggle.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">menu</span>';
    headerInner.insertBefore(toggle, navigation);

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
        if (event.key === "Escape") {
            closeNavigation();
            toggle.focus();
        }
    });
    window.matchMedia("(min-width: 1024px)").addEventListener("change", closeNavigation);
});