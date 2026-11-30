// ================= boot =================
$('hubBrand').querySelector('.hub-logo').innerHTML = logoSvg('hub');
fillGlyphSlots();
document.body.classList.remove('in-kbm', 'in-pad', 'in-touch');
document.body.classList.add('in-' + INPUT.device);
applySettings();
openHub(false);
openTitle();
requestAnimationFrame(frame);
if (location.search.includes('debug')) window.__elTigreAdventures = { game, player, enemies, meta, hub, openHub, startRun, startWave, enterRoom, spawnEnemy, queueSpawn, openBoonModal, RUN_PLAN, toScreen, projs, killEnemy, playerHit, WEAPONS, HERO_WEAPON_AFFINITY, camera, CAM_OFF, saveMeta, renderer, scene, UI, openPause, openSettings, openHowTo, openTitle, endRun, setDevice, settings, touchInput };
