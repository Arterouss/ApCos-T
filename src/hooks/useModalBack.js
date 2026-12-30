import { useEffect, useRef } from "react";

let modalSeq = 0;
let pendingBackPromise = null;

function scheduleHistoryBack() {
  const promise = new Promise((resolve) => {
    let settled = false;
    let timerId = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      window.removeEventListener("popstate", finish);
      if (timerId) clearTimeout(timerId);
      if (pendingBackPromise === promise) {
        pendingBackPromise = null;
      }
      resolve();
    };

    window.addEventListener("popstate", finish, { once: true });
    timerId = setTimeout(finish, 250);
    window.history.back();
  });

  pendingBackPromise = promise;
  return promise;
}

/**
 * useModalBack - Saat modal terbuka, memasukkan "dummy state" ke history.
 * Saat user menekan tombol Back di HP/browser, modal akan tertutup
 * tanpa berpindah halaman.
 *
 * Aman terhadap re-render (onClose via ref), React Router v7 (state di-merge),
 * dan race condition saat menutup lalu langsung membuka modal lain.
 *
 * @param {boolean} isOpen - apakah modal sedang terbuka
 * @param {Function} onClose - fungsi untuk menutup modal
 */
export function useModalBack(isOpen, onClose) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    let pushed = false;
    let closedByPop = false;
    const token = `apicos-modal-${++modalSeq}`;

    const handlePopState = (e) => {
      if (!active || !pushed) return;
      if (e.state?.modalToken !== token) {
        closedByPop = true;
        onCloseRef.current?.();
      }
    };

    const pushModalState = () => {
      if (!active) return;
      window.history.pushState(
        { ...(window.history.state || {}), modalOpen: true, modalToken: token },
        ""
      );
      pushed = true;
      window.addEventListener("popstate", handlePopState);
    };

    if (pendingBackPromise) {
      pendingBackPromise.then(pushModalState);
    } else {
      pushModalState();
    }

    return () => {
      active = false;
      window.removeEventListener("popstate", handlePopState);

      if (pushed && !closedByPop && window.history.state?.modalToken === token) {
        scheduleHistoryBack();
      }
    };
  }, [isOpen]);
}
