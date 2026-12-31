/* En etta på appikonen tills dagens pass är gjort. Finns på iPhone och iPad. Android visar i stället en egen prick när en notis väntar. */
interface Badging { setAppBadge?(count: number): Promise<void>; clearAppBadge?(): Promise<void> }

export function setBadge(on: boolean) {
  const phone = navigator as Badging;
  try {
    void (on ? phone.setAppBadge?.(1) : phone.clearAppBadge?.())?.catch(() => {});
  } catch { /* Ettan är en bekvämlighet. */ }
}
