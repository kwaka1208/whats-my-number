import './style.css';
import { watchConnection } from './firebase';
import { leave, message } from './ui';
import { helpView } from './views/help';
import { homeView } from './views/home';
import { hostView } from './views/host';
import { playView } from './views/play';

function route() {
  leave();
  const [, page, id] = location.hash.replace(/^#/, '').split('/');
  const gid = (id ?? '').toUpperCase();
  const run = page === 'help'
    ? helpView()
    : page === 'host' && gid ? hostView(gid) : page === 'join' && gid ? playView(gid) : homeView();
  Promise.resolve(run).catch(() =>
    message('つながりませんでした', '通信状況を確かめて、ページを読み込み直してください'),
  );
}

const banner = document.createElement('p');
banner.className = 'connection-banner';
banner.setAttribute('role', 'status');
banner.hidden = true;
banner.textContent = '接続が切れています。つながると元に戻ります';
document.body.append(banner);
watchConnection((connected) => {
  banner.hidden = connected;
});

window.addEventListener('hashchange', route);
route();
