"use client";

import { useState, useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { useTheme } from "@/shared/hooks/useTheme";
import useThemeStore from "@/store/themeStore";
import ChangelogModal from "./ChangelogModal";
import { ConfirmModal } from "./Modal";

const ACCENTS = [
  ["coral", "Coral", "#e56a4a"], ["blue", "Blue", "#2563eb"],
  ["teal", "Teal", "#0d9488"], ["violet", "Violet", "#7c3aed"],
  ["pink", "Pink", "#db2777"], ["green", "Green", "#15803d"],
  ["cyan", "Cyan", "#0891b2"], ["indigo", "Indigo", "#4f46e5"],
  ["red", "Red", "#dc2626"], ["gold", "Gold", "#a16207"],
];

function MenuItem({ icon, label, onClick, trailing, danger }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex items-center gap-3 w-full px-3.5 py-1.5 text-[13px] rounded-[10px] transition-colors ${
        danger
          ? "text-red-700 dark:text-red-400 hover:bg-red-500/10"
          : "text-text-main hover:bg-white/50 dark:hover:bg-white/8"
      }`}
    >
      <span aria-hidden="true" className={`material-symbols-outlined text-[18px] ${danger ? "" : "text-text-muted"}`}>
        {icon}
      </span>
      <span className="flex-1 text-left">{label}</span>
      {trailing && <span className="text-base">{trailing}</span>}
    </button>
  );
}

MenuItem.propTypes = {
  icon: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  onClick: PropTypes.func.isRequired,
  trailing: PropTypes.node,
  danger: PropTypes.bool,
};

export default function HeaderMenu({ onLogout }) {
  const [isOpen, setIsOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [shutdownOpen, setShutdownOpen] = useState(false);
  const [isShuttingDown, setIsShuttingDown] = useState(false);
  const { toggleTheme, isDark } = useTheme();
  const { accent, setAccent } = useThemeStore();
  const menuRef = useRef(null);
  const menuPanelRef = useRef(null);
  const triggerRef = useRef(null);

  const handleShutdown = async () => {
    setIsShuttingDown(true);
    try {
      await fetch("/api/version/shutdown", { method: "POST" });
    } catch (e) {
      // Expected to fail as server shuts down; ignore error
    }
    setIsShuttingDown(false);
    setShutdownOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (!isOpen) return;
    document.addEventListener("mousedown", handleClickOutside);
    const frame = requestAnimationFrame(() => {
      menuPanelRef.current?.querySelector('[role="menuitem"]')?.focus();
    });
    const handleEscape = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("keydown", handleEscape);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const close = () => setIsOpen(false);

  const handleMenuKeyDown = (event) => {
    const items = Array.from(menuPanelRef.current?.querySelectorAll('[role="menuitem"]') || []);
    const index = items.indexOf(document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(index + 1) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === "Tab") {
      setIsOpen(false);
    }
  };

  return (
    <>
      <div className="relative" ref={menuRef}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          className="flex size-8 items-center justify-center rounded-full text-text-muted hover:text-text-main hover:bg-white/45 dark:hover:bg-white/8 transition-all"
          title="Menu"
          aria-label={isOpen ? "Close menu" : "Open menu"}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          aria-controls="app-menu"
        >
          <span aria-hidden="true" className="material-symbols-outlined" style={{ fontSize: "18px" }}>grid_view</span>
        </button>

        {isOpen && (
          <div
            ref={menuPanelRef}
            id="app-menu"
            className="absolute right-0 top-full mt-2 w-60 lg-menu rounded-[16px] z-50 lg-materialize origin-top-right overflow-hidden p-1.5"
            role="menu"
            aria-label="App menu"
            onKeyDown={handleMenuKeyDown}
          >
            <MenuItem
              icon="history"
              label="Change Log"
              onClick={() => { close(); setChangelogOpen(true); }}
            />
            <MenuItem
              icon={isDark ? "light_mode" : "dark_mode"}
              label="Theme"
              onClick={() => { toggleTheme(); close(); }}
            />
            <div className="border-t border-border px-4 py-3">
              <p className="text-xs text-text-muted mb-2">Accent color</p>
              <div className="grid grid-cols-5 gap-2">
                {ACCENTS.map(([id, name, color]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAccent(id)}
                    aria-label={`${name} accent`}
                    aria-pressed={accent === id}
                    title={name}
                    className={`size-8 rounded-full border-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${accent === id ? "border-text-main" : "border-transparent"}`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
            <MenuItem
              icon="power_settings_new"
              label="Shutdown"
              danger
              onClick={() => { close(); setShutdownOpen(true); }}
            />
            <MenuItem
              icon="logout"
              label="Logout"
              danger
              onClick={() => { close(); onLogout(); }}
            />
          </div>
        )}
      </div>

      <ChangelogModal isOpen={changelogOpen} onClose={() => setChangelogOpen(false)} />
      <ConfirmModal
        isOpen={shutdownOpen}
        onClose={() => setShutdownOpen(false)}
        onConfirm={handleShutdown}
        title="Close Proxy"
        message="Are you sure you want to close the proxy server?"
        confirmText="Close"
        cancelText="Cancel"
        variant="danger"
        loading={isShuttingDown}
      />
    </>
  );
}

HeaderMenu.propTypes = {
  onLogout: PropTypes.func.isRequired,
};
