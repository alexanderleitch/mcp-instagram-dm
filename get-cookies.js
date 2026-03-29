// Run this script in Chrome Console (F12) on the Instagram page
// Copy the output and use it to configure your environment variables

(async () => {
  console.log('%c INSTAGRAM COOKIE GUIDE', 'font-size: 20px; color: #E1306C;');
  console.log('%c 1. Open DevTools on this page (F12)', 'font-size: 14px;');
  console.log('%c 2. Go to the "Application" tab', 'font-size: 14px;');
  console.log('%c 3. In the left menu, click Cookies > https://www.instagram.com', 'font-size: 14px;');
  console.log('%c 4. Find "sessionid" row and copy its Value', 'font-size: 14px;');
  console.log('%c 5. Also copy the "csrftoken" value', 'font-size: 14px;');
  console.log('%c 6. Also copy the "ds_user_id" value', 'font-size: 14px;');
  console.log('');
  console.log('%c Set these as environment variables:', 'font-size: 14px; color: #00ff00;');
  console.log('INSTAGRAM_SESSION_ID=<sessionid value>');
  console.log('INSTAGRAM_CSRF_TOKEN=<csrftoken value>');
  console.log('INSTAGRAM_DS_USER_ID=<ds_user_id value>');
})();
