if (typeof tailwind !== "undefined") {
    tailwind.config = {
    theme: {
        extend: {
            colors: {
                "primary-fixed-dim": "#e9c176",
                "surface-dim": "#e7d7cd",
                "on-primary-container": "#4e3700",
                "surface-container-lowest": "#ffffff",
                tertiary: "#9a442d",
                "primary-fixed": "#ffdea5",
                "on-tertiary-fixed-variant": "#7c2e19",
                "on-secondary-fixed-variant": "#574500",
                "inverse-on-surface": "#ffede4",
                "secondary-container": "#fed65b",
                "surface-container-highest": "#f0dfd6",
                "on-tertiary-fixed": "#3c0800",
                "outline-variant": "#d1c5b4",
                "tertiary-fixed": "#ffdbd2",
                "tertiary-container": "#f2886c",
                "surface-container-low": "#fff1e9",
                "surface-variant": "#f0dfd6",
                "on-surface-variant": "#4e4639",
                error: "#ba1a1a",
                "secondary-fixed-dim": "#e9c349",
                "on-background": "#221a14",
                background: "#fff8f5",
                "on-primary": "#ffffff",
                "on-secondary-fixed": "#241a00",
                "error-container": "#ffdad6",
                primary: "#775a19",
                "inverse-surface": "#382e28",
                secondary: "#735c00",
                "on-secondary-container": "#745c00",
                "on-primary-fixed-variant": "#5d4201",
                "inverse-primary": "#e9c176",
                "on-surface": "#221a14",
                "on-primary-fixed": "#261900",
                "secondary-fixed": "#ffe088",
                outline: "#7f7667",
                surface: "#fff8f5",
                "on-secondary": "#ffffff",
                "surface-container-high": "#f6e5db",
                "surface-container": "#fcebe1",
                "surface-bright": "#fff8f5",
                "on-tertiary": "#ffffff",
                "primary-container": "#c5a059",
                "surface-tint": "#775a19",
                "on-error": "#ffffff",
                "on-tertiary-container": "#6c220e",
                "on-error-container": "#93000a"
            },
            borderRadius: {
                DEFAULT: "0.25rem",
                lg: "0.5rem",
                xl: "0.75rem",
                full: "9999px"
            },
            spacing: {
                "container-max": "1200px",
                base: "8px",
                xs: "4px",
                md: "24px",
                sm: "12px",
                lg: "40px",
                gutter: "24px",
                xl: "64px"
            },
            fontFamily: {
                "label-sm": ["Inter"],
                "body-md": ["Inter"],
                "headline-lg": ["Playfair Display"],
                "title-md": ["Playfair Display"],
                "body-lg": ["Inter"],
                "display-lg": ["Playfair Display"],
                "headline-lg-mobile": ["Playfair Display"],
                "label-md": ["Inter"]
            },
            fontSize: {
                "label-sm": ["12px", { lineHeight: "1.2", letterSpacing: "0.1em", fontWeight: "500" }],
                "body-md": ["16px", { lineHeight: "1.6", fontWeight: "400" }],
                "headline-lg": ["32px", { lineHeight: "1.3", fontWeight: "700" }],
                "title-md": ["24px", { lineHeight: "1.4", fontWeight: "600" }],
                "body-lg": ["18px", { lineHeight: "1.6", fontWeight: "400" }],
                "display-lg": ["48px", { lineHeight: "1.2", letterSpacing: "-0.02em", fontWeight: "700" }],
                "headline-lg-mobile": ["28px", { lineHeight: "1.3", fontWeight: "700" }],
                "label-md": ["14px", { lineHeight: "1.2", letterSpacing: "0.05em", fontWeight: "600" }]
            }
        }
    }
    };
}
