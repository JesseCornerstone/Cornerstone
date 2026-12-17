const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const PDFJS = require('pdf-parse/lib/pdf.js/v1.10.100/build/pdf.js');

const origin = process.env.INTERACTIVE_REPORT_TEST_ORIGIN || 'http://127.0.0.1:4173';

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

async function main() {
  const browser = await puppeteer.launch({
    executablePath: findBrowserExecutable(),
    headless: true,
    args: ['--disable-gpu', '--no-sandbox']
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
    await page.evaluateOnNewDocument(() => {
      window.__LOT_WISE_PAYWALL_ENABLED__ = false;
    });
    await page.goto(`${origin}/Index.html`, { waitUntil: 'domcontentloaded' });
    const overlayFilterResult = await page.evaluate(async testOrigin => {
      const hub = await import('/Js/council-hub.js?v=interactive-report-browser-test');
      const collection = items => ({ toArray: () => items });
      const selectionLayer = { title: 'Selected parcel', visible: false, minScale: 5000, maxScale: 50 };
      const zoningLayer = { title: 'MBRC Zoning Test', visible: false, minScale: 5000, maxScale: 50 };
      const floodLayer = { title: 'Flood overlay', visible: true, minScale: 5000, maxScale: 50 };
      const planningGroup = {
        title: 'Planning overlays',
        visible: false,
        layers: collection([zoningLayer, floodLayer])
      };
      const fakeView = {
        map: { layers: collection([planningGroup, selectionLayer]) },
        requestUpdate: () => {}
      };
      const selection = hub.applyInteractiveReportOverlay(fakeView, {
        overlayTitle: 'Zoning',
        layerTitles: ['MBRC Zoning Test'],
        selectionLayer
      });
      const interactiveMapUrl = `${testOrigin}/MBRC.html?interactiveMap=1&lot=636&plan=SP350483`;
      const address = '1 Romach Street, Morayfield QLD 4506';
      const html = hub.composeLandscapePropertyReport({
        title: hub.formatPropertyReportTitle({ address }),
        address,
        lot: '636SP350483',
        area: '800 m2',
        propertyClass: 'Freehold',
        council: 'City of Moreton Bay',
        generatedAt: new Date(),
        baseShot: {
          dataUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
          scaleText: '1:1000'
        },
        shots: [{
          id: 'rpt-zoning',
          title: 'Zoning',
          dataUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
          scaleText: '1:1000',
          overlayLayers: ['MBRC Zoning Test'],
          legendHTML: '<div class="row">Test zone</div>'
        }],
        detailPages: [],
        setbackResults: {
          regime: 'mbrc-suburban',
          context: { route: 'suburban' },
          classLabel: 'Standard lot & Residential',
          areaSqm: 800,
          wallHeight: 5.5,
          rows: [
            { boundary: 'Lot metrics', value: '13 m frontage / 56 m depth' },
            { boundary: 'Planning context', value: 'Residential precinct' },
            { boundary: 'Wall height used', value: '5.5 m' },
            { boundary: 'Primary frontage', value: '4.5 m', detail: 'Applies to the ground storey.' },
            ...Array.from({ length: 9 }, (_, index) => ({
              boundary: `Setback condition ${index + 1}`,
              value: 'Confirm applicable clearance',
              detail: 'The clearance depends on the selected parcel, the proposal and which boundary the structure faces. Confirm the applicable planning scheme provision.'
            })),
            { boundary: 'Rear boundary', value: '3 m', detail: 'QDC Table A2 narrow frontage band 10.001 to 12.5 m.' },
            { boundary: 'Width trigger', value: '15 m or less', detail: 'Narrow frontage assessment.' }
          ],
          notes: ['Confirm the dimensions against the survey plan.'],
          sourceLabel: 'Council setback source',
          sourceUrl: `${testOrigin}/setback-source`
        },
        interactiveMapUrl
      });
      document.open();
      document.write(html);
      document.close();
      return {
        matched: selection.matched,
        groupVisible: planningGroup.visible,
        zoningVisible: zoningLayer.visible,
        floodVisible: floodLayer.visible,
        selectionVisible: selectionLayer.visible,
        selectedMinScale: zoningLayer.minScale,
        selectedMaxScale: zoningLayer.maxScale
      };
    }, origin);
    assert.deepEqual(overlayFilterResult, {
      matched: 1,
      groupVisible: true,
      zoningVisible: true,
      floodVisible: false,
      selectionVisible: true,
      selectedMinScale: 0,
      selectedMaxScale: 0
    });

    await page.waitForSelector('#propertyMapImage.report-panzoom');
    const screenResult = await page.evaluate(() => {
      const propertyMap = document.getElementById('propertyMapImage');
      const image = propertyMap?.querySelector('.property-map-static.report-panzoom-image');
      return {
        propertyMapFound: Boolean(propertyMap),
        propertyImageFound: Boolean(image),
        propertyImageSource: image?.getAttribute('src') || '',
        propertyImageAlt: image?.getAttribute('alt') || '',
        propertyControlCount: propertyMap?.querySelectorAll('[data-panzoom-action]').length || 0,
        propertyHint: propertyMap?.querySelector('.panzoom-hint')?.textContent || '',
        panzoomMapCount: document.querySelectorAll('.report-panzoom').length,
        liveFrameCount: document.querySelectorAll('iframe, .interactive-map-frame').length,
        liveMapStatusCount: document.querySelectorAll('.interactive-map-loading, .interactive-map-toolbar').length,
        openFullMapCount: Array.from(document.querySelectorAll('a')).filter(link => /open full map/i.test(link.textContent)).length,
        liveMapRequestCount: performance.getEntriesByType('resource')
          .filter(entry => /\/MBRC\.html(?:[?#]|$)/i.test(entry.name)).length,
        exportBarDisplay: getComputedStyle(document.querySelector('.report-export-bar')).display
      };
    });
    assert.equal(screenResult.propertyMapFound, true);
    assert.equal(screenResult.propertyImageFound, true);
    assert.match(screenResult.propertyImageSource, /^data:image\/gif;base64,/);
    assert.match(screenResult.propertyImageAlt, /aerial map/i);
    assert.equal(screenResult.propertyControlCount, 3);
    assert.match(screenResult.propertyHint, /scroll or pinch to zoom/i);
    assert.equal(screenResult.panzoomMapCount, 2);
    assert.equal(screenResult.liveFrameCount, 0);
    assert.equal(screenResult.liveMapStatusCount, 0);
    assert.equal(screenResult.openFullMapCount, 0);
    assert.equal(screenResult.liveMapRequestCount, 0);
    assert.notEqual(screenResult.exportBarDisplay, 'none');
    await page.setViewport({ width: 390, height: 640, deviceScaleFactor: 1 });
    const narrowLayout = await page.evaluate(() => ({
      viewportWidth: document.documentElement.clientWidth,
      widestPage: Math.max(...Array.from(document.querySelectorAll('.report-page'), page => page.getBoundingClientRect().width)),
      cornerRadii: Array.from(document.querySelectorAll('.property-map, .overlay-map, .legend-panel, .detail-panel'),
        panel => getComputedStyle(panel).borderTopLeftRadius)
    }));
    assert.ok(narrowLayout.widestPage <= narrowLayout.viewportWidth);
    assert.ok(narrowLayout.cornerRadii.length && narrowLayout.cornerRadii.every(radius => radius === '0px'));
    await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
    assert.match(await page.$eval('#summary a[href="#setbacks"]', link => link.textContent), /Setbacks/);
    assert.equal(await page.$$eval('#setbacks tbody tr', rows => rows.length), 12);
    assert.deepEqual(await page.$$eval('#setbacks thead th', cells => cells.map(cell => cell.textContent)), ['Item', 'Result']);
    const setbackTable = await page.$eval('#setbacks table', table => table.textContent);
    assert.match(setbackTable, /Allowed site coverage\s+50% \(approx\. 400 m²\)/);
    assert.doesNotMatch(setbackTable, /width trigger|narrow frontage|lot metrics|planning context|wall height used/i);
    assert.match(await page.$eval('#setbacks .report-setback-context', context => context.textContent), /Standard lot & Residential.*5\.5 m/);
    assert.equal(await page.$eval('#setbacks details', details => details.open), false);
    assert.match(await page.$eval('#setbacks details', details => details.textContent), /Confirm the dimensions against the survey plan/);
    assert.match(await page.$eval('#setbacks a[href="#setback-references"]', link => link.textContent), /references/i);
    assert.match(await page.$eval('#setback-references table', table => table.textContent), /Site cover\s+Site cover by precinct\s+50% of lot area/);

    const panzoom = await page.$('#propertyMapImage');
    await panzoom.evaluate(element => element.scrollIntoView({ block: 'center' }));
    const panzoomBox = await panzoom.boundingBox();
    assert.ok(panzoomBox && panzoomBox.width > 0 && panzoomBox.height > 0);
    const centerX = panzoomBox.x + panzoomBox.width / 2;
    const centerY = panzoomBox.y + panzoomBox.height / 2;
    await panzoom.evaluate(element => {
      const rect = element.getBoundingClientRect();
      element.dispatchEvent(new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaY: -500,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2
      }));
    });
    await page.waitForFunction(() => Number(document.getElementById('propertyMapImage')?.dataset.zoom || 1) > 1);
    const zoomedState = await panzoom.evaluate(element => ({
      zoom: Number(element.dataset.zoom),
      level: element.querySelector('.panzoom-level')?.textContent,
      transform: getComputedStyle(element.querySelector('.report-panzoom-image')).transform
    }));
    assert.ok(zoomedState.zoom > 1);
    assert.notEqual(zoomedState.level, '100%');
    assert.notEqual(zoomedState.transform, 'none');
    await page.mouse.move(centerX, centerY);
    await page.mouse.down();
    await page.mouse.move(centerX + 35, centerY + 25, { steps: 4 });
    await page.mouse.up();
    const draggedTransform = await panzoom.$eval('.report-panzoom-image', image => getComputedStyle(image).transform);
    assert.notEqual(draggedTransform, zoomedState.transform);
    await panzoom.$eval('[data-panzoom-action="reset"]', button => button.click());
    assert.equal(await panzoom.evaluate(element => element.querySelector('.panzoom-level')?.textContent), '100%');

    const printTriggered = await page.evaluate(() => {
      window.__printTriggered = false;
      window.print = () => { window.__printTriggered = true; };
      document.getElementById('printStaticReport').click();
      return window.__printTriggered;
    });
    assert.equal(printTriggered, true);
    assert.equal(await page.title(), 'Lot Companion - 1 Romach St, Morayfield QLD 4506');

    await page.emulateMediaType('print');
    const printResult = await page.evaluate(() => ({
      liveFrameCount: document.querySelectorAll('iframe, .interactive-map-frame').length,
      staticDisplay: getComputedStyle(document.querySelector('#propertyMapImage .property-map-static')).display,
      panzoomControlsDisplay: getComputedStyle(document.querySelector('#propertyMapImage .panzoom-controls')).display,
      panzoomTransform: getComputedStyle(document.querySelector('#propertyMapImage .report-panzoom-image')).transform,
      exportBarDisplay: getComputedStyle(document.querySelector('.report-export-bar')).display,
      pdfHintDisplay: getComputedStyle(document.querySelector('#propertyMapImage .pdf-map-hint')).display
    }));
    assert.equal(printResult.liveFrameCount, 0);
    assert.equal(printResult.staticDisplay, 'block');
    assert.equal(printResult.panzoomControlsDisplay, 'none');
    assert.equal(printResult.panzoomTransform, 'none');
    assert.equal(printResult.exportBarDisplay, 'none');
    assert.equal(printResult.pdfHintDisplay, 'block');
    const pdf = await page.pdf({
      format: 'A4',
      landscape: true,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 }
    });
    assert.ok(pdf.length > 1000);
    assert.equal(Buffer.from(pdf).subarray(0, 5).toString('ascii'), '%PDF-');
    PDFJS.disableWorker = true;
    const pdfDocument = await PDFJS.getDocument(Buffer.from(pdf));
    const setbackPage = await pdfDocument.getPage(4);
    // PDF.js can split text in the report's variable font into individual glyphs.
    const setbackText = (await setbackPage.getTextContent()).items.map(item => item.str).join('').replace(/\s/g, '');
    assert.match(setbackText, /Setbacks.*Primaryfrontage.*4\.5m.*Rearboundary.*3m/);
    assert.match(setbackText, /Allowedsitecoverage50%\(approx\.400m²\)/);
    assert.doesNotMatch(setbackText, /Widthtrigger|Narrowfrontage|Calculationnotes|Confirmthedimensionsagainstthesurveyplan/i);
    assert.match(setbackText, /Councilsetbacksource/);
    assert.ok((await setbackPage.getAnnotations()).some(annotation => annotation.url === `${origin}/setback-source`));
    const referencePage = await pdfDocument.getPage(5);
    const referenceText = (await referencePage.getTextContent()).items.map(item => item.str).join('').replace(/\s/g, '');
    assert.match(referenceText, /Setbackreferences.*Sitecoverbyprecinct.*50%oflotarea/);
    const pdfLinks = [];
    for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
      const pdfPage = await pdfDocument.getPage(pageNumber);
      const annotations = await pdfPage.getAnnotations();
      annotations.forEach(annotation => {
        if (annotation.url) pdfLinks.push(annotation.url);
      });
    }
    await pdfDocument.destroy();
    const parsedPdfLinks = pdfLinks.map(url => new URL(url));
    assert.equal(parsedPdfLinks.some(url =>
      url.pathname.endsWith('/MBRC.html') &&
      url.searchParams.get('mapOnly') === '1' &&
      url.searchParams.get('lot') === '636' &&
      url.searchParams.get('plan') === 'SP350483' &&
      url.searchParams.get('overlay') === 'Report overlays' &&
      url.searchParams.getAll('layer').includes('MBRC Zoning Test')
    ), false, 'The saved PDF should not contain the removed single-lot map link.');
    assert.equal(parsedPdfLinks.some(url =>
      url.searchParams.get('overlay') === 'Zoning' &&
      url.searchParams.getAll('layer').includes('MBRC Zoning Test')
    ), false, 'The saved PDF should not contain an overlay live-map link.');
  } finally {
    await browser.close();
  }

  console.log('Static report-map pan/zoom browser test passed.');
}

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    path.join(process.env.ProgramFiles || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['ProgramFiles(x86)'] || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.LocalAppData || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.ProgramFiles || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe')
  ].filter(Boolean);
  const executable = candidates.find(candidate => fs.existsSync(candidate));
  if(!executable) throw new Error('Chrome or Edge is required for the interactive report-map test.');
  return executable;
}
