/**
 * 端末の向きに合わせて画面の中身を回転させる。
 *
 * ブラウザから端末の回転ロックは解除できないため、傾きセンサーで端末の向きを読み取り、
 * ブラウザがすでに回転させている角度との差だけ、CSS で中身を回転させる。
 * 回転ロックがかかっていなければ差は 0 になり、ふだんどおりの表示になる。
 */

type Quarter = 0 | 90 | 180 | 270;

interface PermissionCapable {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

const SNAP_DEGREES = 35; // 縦・横の軸からこの角度以内に入ったら、その向きとみなす
const SETTLE_MS = 250; // ブラウザ自身の回転と重ならないよう、少し待ってから反映する

export function startAutoRotate(): () => void {
  if (typeof DeviceOrientationEvent === 'undefined') return () => {};

  const root = document.documentElement;
  let deviceAngle: Quarter = 0;
  let pending: Quarter = 0;
  let settleTimer = 0;

  function screenAngle(): Quarter {
    const legacy = (window as { orientation?: number }).orientation;
    const angle = screen.orientation?.angle ?? (typeof legacy === 'number' ? legacy : 0);
    return (((Math.round(angle / 90) * 90) % 360) + 360) % 360 as Quarter;
  }

  function apply() {
    const rotate = ((deviceAngle - screenAngle()) % 360 + 360) % 360;
    if (rotate === 0) {
      root.classList.remove('rotated');
      return;
    }
    const sideways = rotate === 90 || rotate === 270;
    root.style.setProperty('--rotate', `${rotate}deg`);
    root.style.setProperty('--rotated-width', `${sideways ? window.innerHeight : window.innerWidth}px`);
    root.style.setProperty('--rotated-height', `${sideways ? window.innerWidth : window.innerHeight}px`);
    root.classList.add('rotated');
  }

  function onOrientation(e: DeviceOrientationEvent) {
    if (e.beta == null || e.gamma == null) return;
    const b = (e.beta * Math.PI) / 180;
    const g = (e.gamma * Math.PI) / 180;
    // 「上」の方向を端末の座標で表したもの（x: 端末の右、y: 端末の上）
    const upX = -Math.sin(g) * Math.cos(b);
    const upY = Math.sin(b);
    // 端末を水平に寝かせているときは向きが決まらないので、前の向きを保つ
    if (Math.hypot(upX, upY) < 0.5) return;
    const theta = (Math.atan2(upX, upY) * 180) / Math.PI; // 0: 端末の上が上、90: 端末の右が上
    const nearest = (((Math.round(theta / 90) * 90) % 360) + 360) % 360 as Quarter;
    const diff = Math.abs(((theta - nearest + 540) % 360) - 180);
    if (diff > SNAP_DEGREES || nearest === pending) return;
    pending = nearest;
    clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      deviceAngle = pending;
      apply();
    }, SETTLE_MS);
  }

  function listen() {
    window.addEventListener('deviceorientation', onOrientation);
  }

  // iPhone は、画面に触れたときに許可を求める必要がある
  const permission = (DeviceOrientationEvent as unknown as PermissionCapable).requestPermission;
  const askPermission = () => {
    permission?.call(DeviceOrientationEvent).then((state) => state === 'granted' && listen()).catch(() => {});
  };
  if (permission) {
    // 以前に許可していれば、すぐに使える
    const waitForTap = () => document.addEventListener('click', askPermission, { once: true, capture: true });
    permission
      .call(DeviceOrientationEvent)
      .then((state) => (state === 'granted' ? listen() : waitForTap()))
      .catch(waitForTap);
  } else {
    listen();
  }

  const onResize = () => apply();
  window.addEventListener('resize', onResize);
  screen.orientation?.addEventListener('change', onResize);

  return () => {
    clearTimeout(settleTimer);
    window.removeEventListener('deviceorientation', onOrientation);
    window.removeEventListener('resize', onResize);
    screen.orientation?.removeEventListener('change', onResize);
    document.removeEventListener('click', askPermission, { capture: true });
    root.classList.remove('rotated');
  };
}
