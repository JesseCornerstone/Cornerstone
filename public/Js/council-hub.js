// Shared low-level helpers for the independent council page brains.
// Council-specific map, report, and access-flow decisions stay in Js/councils/*.js.

export const $ = id => document.getElementById(id);

export const setText = (id, text) => {
  const el = $(id);
  if (el) el.textContent = text;
};

export const showLoading = on => {
  const mask = $('loadingMask');
  if (mask) mask.style.display = on ? 'flex' : 'none';
};

const liveMeasurementTools = new WeakMap();
const liveMeasurementStates = new WeakMap();

export const isLiveMeasurementActive = view => {
  const measurement = liveMeasurementStates.get(view)?.measurement;
  return measurement?.activeTool === 'distance' || measurement?.activeTool === 'area';
};

export const getLiveMeasurementSnappingStatus = view => {
  const state = liveMeasurementStates.get(view);
  const snapping = state?.measurement?.activeWidget?.snappingOptions;
  return {
    supported: state?.snapping?.supported === true,
    configured: state?.snapping?.configured === true,
    enabled: snapping?.enabled === true,
    featureEnabled: snapping?.featureEnabled === true,
    sourceCount: Number(snapping?.featureSources?.length || 0)
  };
};

const isFullLiveMap = (windowRef = typeof window !== 'undefined' ? window : null) => {
  if (!windowRef || windowRef.__LOT_WISE_FILE_MODE__ || windowRef.__LOT_WISE_VA_AUTOMATION__) {
    return false;
  }

  try {
    const url = new URL(windowRef.location.href);
    return !/\/__va-report-ui(?:\/|$)/i.test(url.pathname)
      && url.searchParams.get('mapOnly') !== '1';
  } catch {
    return false;
  }
};

/**
 * Add ArcGIS' scale-aware distance and area measurement widget to a full,
 * interactive map. File-mode pages, report automation, and the map embedded
 * inside a report deliberately skip this control.
 */
export async function installLiveMeasurementTool(view, options = {}) {
  if (!view?.ui || !isFullLiveMap()) return null;
  if (liveMeasurementTools.has(view)) return liveMeasurementTools.get(view);

  const pending = (async () => {
    const arcgisVersion = /^\d+\.\d+$/.test(String(options.arcgisVersion || ''))
      ? String(options.arcgisVersion)
      : '4.30';
    const [measurementModule, expandModule] = await Promise.all([
      import(`https://js.arcgis.com/${arcgisVersion}/@arcgis/core/widgets/Measurement.js`),
      import(`https://js.arcgis.com/${arcgisVersion}/@arcgis/core/widgets/Expand.js`)
    ]);

    if (!isFullLiveMap() || view.destroyed) return null;

    const Measurement = measurementModule.default;
    const Expand = expandModule.default;
    const panel = document.createElement('div');
    panel.className = 'esri-widget lot-wise-measurement-panel';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', 'Map measurement tools');

    const header = document.createElement('div');
    header.className = 'lot-wise-measurement__header';
    const titleRow = document.createElement('div');
    titleRow.className = 'lot-wise-measurement__title-row';
    const heading = document.createElement('strong');
    heading.className = 'lot-wise-measurement__heading';
    heading.textContent = 'Measure';
    const modeStatus = document.createElement('span');
    modeStatus.className = 'lot-wise-measurement__status';
    modeStatus.textContent = 'Ready';
    titleRow.append(heading, modeStatus);
    const hint = document.createElement('p');
    hint.className = 'lot-wise-measurement__hint';
    hint.textContent = 'Choose a tool, then click the map. Parcel selection pauses while measuring.';
    header.append(titleRow, hint);

    const controls = document.createElement('div');
    controls.className = 'lot-wise-measurement__controls';
    const distanceButton = document.createElement('button');
    const areaButton = document.createElement('button');
    const clearButton = document.createElement('button');
    const configureButton = (button, label, title, modifier) => {
      button.type = 'button';
      button.className = `lot-wise-measurement__button ${modifier}`;
      button.textContent = label;
      button.title = title;
    };
    configureButton(distanceButton, 'Distance', 'Measure ground distance', 'lot-wise-measurement__button--tool');
    configureButton(areaButton, 'Area', 'Measure ground area', 'lot-wise-measurement__button--tool');
    configureButton(clearButton, 'Clear', 'Clear the current measurement', 'lot-wise-measurement__button--clear');
    controls.append(distanceButton, areaButton, clearButton);

    const measurementHost = document.createElement('div');
    measurementHost.className = 'lot-wise-measurement__body';
    const measurement = new Measurement({ view, activeTool: null, container: measurementHost });
    panel.append(header, controls, measurementHost);
    const expand = new Expand({
      id: 'lot-wise-live-measurement',
      view,
      content: panel,
      expanded: false,
      expandIconClass: 'esri-icon-measure',
      expandTooltip: 'Measure distance or area',
      collapseTooltip: 'Close measuring tools',
      group: 'top-right'
    });
    const snappingState = {
      supported: false,
      configured: false
    };
    liveMeasurementStates.set(view, { measurement, expand, snapping: snappingState });

    const hasSnappingSource = typeof options.getSnappingLayers === 'function'
      || options.snappingLayers != null;
    const snappingLayersReady = hasSnappingSource
      ? (async () => {
          const requested = typeof options.getSnappingLayers === 'function'
            ? await options.getSnappingLayers()
            : await options.snappingLayers;
          const candidates = Array.isArray(requested)
            ? requested
            : requested
              ? [requested]
              : [];
          const seen = new Set();
          const layers = candidates.filter(layer => {
            if (!layer || seen.has(layer)) return false;
            seen.add(layer);
            return layer.type === 'feature' || layer.type === 'graphics';
          });

          await Promise.allSettled(layers.map(layer => layer.load?.()));
          await Promise.allSettled(layers.map(layer => view.whenLayerView?.(layer)));
          return layers;
        })().catch(error => {
          console.warn('Measurement snapping layers could not be prepared', error);
          return [];
        })
      : Promise.resolve([]);

    const configureSnapping = async activeWidget => {
      if (!hasSnappingSource || !activeWidget || !('snappingOptions' in activeWidget)) return;
      snappingState.supported = true;
      const layers = await snappingLayersReady;
      if (measurement.activeWidget !== activeWidget || !layers.length) return;

      const distance = Number(options.snappingDistance);
      activeWidget.snappingOptions = {
        enabled: true,
        selfEnabled: true,
        featureEnabled: true,
        ...(Number.isFinite(distance) && distance > 0 ? { distance } : {}),
        featureSources: layers.map(layer => ({ layer, enabled: true }))
      };
      snappingState.configured = activeWidget.snappingOptions?.enabled === true
        && Number(activeWidget.snappingOptions?.featureSources?.length || 0) > 0;
      panel.dataset.snapping = snappingState.configured ? 'ready' : 'unavailable';
      panel.dataset.snappingSourceCount = String(activeWidget.snappingOptions?.featureSources?.length || 0);
    };

    const configureMetricUnits = activeWidget => {
      if (!activeWidget) return;
      const unit = measurement.activeTool === 'area' ? 'square-meters' : 'meters';
      try { activeWidget.unitOptions = [unit]; } catch {}
      try { activeWidget.unit = unit; } catch {}
    };

    const clearMeasurement = () => {
      try { measurement.clear(); } catch {}
      try { measurement.activeTool = null; } catch {}
    };
    const clearForReport = () => {
      clearMeasurement();
      try { expand.expanded = false; } catch {}
    };

    const selectTool = tool => {
      try { measurement.clear(); } catch {}
      measurement.activeTool = tool;
    };
    const updateButtons = activeTool => {
      const active = activeTool === 'distance' || activeTool === 'area';
      distanceButton.setAttribute('aria-pressed', String(activeTool === 'distance'));
      areaButton.setAttribute('aria-pressed', String(activeTool === 'area'));
      clearButton.disabled = !active;
      panel.classList.toggle('is-active', active);
      modeStatus.textContent = active ? 'Measuring' : 'Ready';
    };
    distanceButton.addEventListener('click', () => selectTool('distance'));
    areaButton.addEventListener('click', () => selectTool('area'));
    clearButton.addEventListener('click', clearMeasurement);
    measurement.watch('activeTool', updateButtons);
    measurement.watch('activeWidget', activeWidget => {
      configureMetricUnits(activeWidget);
      configureSnapping(activeWidget).catch(error => {
        console.warn('Measurement snapping could not be enabled', error);
      });
    });
    expand.watch('expanded', expanded => {
      if (!expanded && isLiveMeasurementActive(view)) clearMeasurement();
    });
    updateButtons(measurement.activeTool);

    view.ui.add(expand, {
      position: options.position || 'top-right',
      index: Number.isInteger(options.index) ? options.index : 1
    });

    // Measurement graphics are useful on the live map, but must never be
    // carried into a generated report map image.
    document.getElementById('btnPrintReport')?.addEventListener('click', clearForReport, true);
    window.addEventListener('beforeprint', clearForReport);

    return Object.freeze({ measurement, expand, clear: clearForReport });
  })().catch(error => {
    console.warn('Live measurement tool could not be loaded', error);
    return null;
  });

  liveMeasurementTools.set(view, pending);
  return pending;
}

const firstCompletedSearchResult = event => {
  const groups = Array.isArray(event?.results) ? event.results : [];
  const lotPlanGroup = groups.find(group => /lot\s*\/?\s*plan/i.test(group?.source?.name || ''));
  const lotPlanResult = Array.isArray(lotPlanGroup?.results) ? lotPlanGroup.results[0] : null;
  if(lotPlanResult) return lotPlanResult;
  for (const group of groups) {
    const result = Array.isArray(group?.results) ? group.results[0] : null;
    if (result) return result;
  }
  return null;
};

const searchResultMapPoint = result => {
  const geometry = result?.feature?.geometry;
  if (geometry?.type === 'point') return geometry;
  return geometry?.centroid
    || geometry?.extent?.center
    || result?.extent?.center
    || null;
};

const searchResultSelectionKey = (result, mapPoint) => {
  const spatialReference = mapPoint?.spatialReference;
  const wkid = spatialReference?.latestWkid || spatialReference?.wkid || '';
  const x = Number(mapPoint?.x ?? mapPoint?.longitude);
  const y = Number(mapPoint?.y ?? mapPoint?.latitude);
  const precision = Math.abs(x) <= 180 && Math.abs(y) <= 90 ? 7 : 3;
  const position = Number.isFinite(x) && Number.isFinite(y)
    ? `${x.toFixed(precision)},${y.toFixed(precision)},${wkid}`
    : '';
  return position || String(result?.name || '').trim();
};

/**
 * Make running a Search widget query select the located parcel in the same
 * way as a map click. Search emits both search-complete and select-result for
 * an auto-selected result, so suppress the second copy of the same location.
 */
export function wireSearchResultSelection(search, selectAtMapPoint) {
  if(!search || typeof search.on !== 'function' || typeof selectAtMapPoint !== 'function'){
    return { remove(){} };
  }

  let lastKey = '';
  let lastRunAt = 0;
  let activeSelection = Promise.resolve();

  const activate = result => {
    const mapPoint = searchResultMapPoint(result);
    if(!mapPoint) return activeSelection;

    const key = searchResultSelectionKey(result, mapPoint);
    const now = Date.now();
    if(key && key === lastKey && now - lastRunAt < 1500) return activeSelection;
    lastKey = key;
    lastRunAt = now;

    activeSelection = Promise.resolve(selectAtMapPoint(mapPoint, { searchResult: result })).catch(error => {
      console.warn('Search parcel selection failed', error);
    });
    return activeSelection;
  };

  const handles = [
    search.on('search-complete', event => activate(firstCompletedSearchResult(event))),
    search.on('select-result', event => activate(event?.result))
  ];

  return {
    remove(){
      for(const handle of handles){
        try{ handle?.remove?.(); }catch{}
      }
    }
  };
}

const CADASTRAL_COMBINED_FIELD_KEYS = new Set([
  'LOTPLAN', 'LOTPLANNO', 'LOTPLANTXT', 'LOTPLANTEXT'
]);
const CADASTRAL_LOT_FIELD_KEYS = new Set([
  'LOT', 'LOTNO', 'LOTNUMBER', 'LOTNUM'
]);
const CADASTRAL_PLAN_FIELD_KEYS = new Set([
  'PLAN', 'PLANNO', 'PLANNUMBER', 'PLANNUM'
]);

const cadastralFieldKey = value => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export const normalizeCadastralLot = value => {
  const compact = cadastralFieldKey(value);
  return compact.replace(/^0+(?=\d)/, '');
};

export const normalizeCadastralPlan = value => {
  const compact = cadastralFieldKey(value);
  const parts = compact.match(/^([A-Z]+)(\d+)$/);
  if(!parts) return compact;
  return `${parts[1]}${parts[2].replace(/^0+(?=\d)/, '')}`;
};

/**
 * Compare both parts of a cadastral identifier. Attribute names are matched
 * punctuation-insensitively so council fields such as PLAN_ are recognised.
 */
export function isExactCadastralLotPlan(featureOrAttributes, lot, plan) {
  const attributes = featureOrAttributes?.attributes || featureOrAttributes || {};
  const wantedLot = normalizeCadastralLot(lot);
  const wantedPlan = normalizeCadastralPlan(plan);
  if(!wantedLot || !wantedPlan) return false;

  let foundLot = null;
  let foundPlan = null;
  const wantedCombined = `${wantedLot}${wantedPlan}`;
  const rawWantedCombined = `${cadastralFieldKey(lot)}${cadastralFieldKey(plan)}`;
  for(const [name, rawValue] of Object.entries(attributes)){
    if(rawValue === null || rawValue === undefined || String(rawValue).trim() === '') continue;
    const key = cadastralFieldKey(name);
    if(CADASTRAL_COMBINED_FIELD_KEYS.has(key)){
      const combined = cadastralFieldKey(rawValue);
      if(combined === rawWantedCombined || combined === wantedCombined) return true;
      if(combined.endsWith(wantedPlan)
        && normalizeCadastralLot(combined.slice(0, -wantedPlan.length)) === wantedLot){
        return true;
      }
    }
    if(foundLot === null && CADASTRAL_LOT_FIELD_KEYS.has(key)) foundLot = rawValue;
    if(foundPlan === null && CADASTRAL_PLAN_FIELD_KEYS.has(key)) foundPlan = rawValue;
  }
  return normalizeCadastralLot(foundLot) === wantedLot
    && normalizeCadastralPlan(foundPlan) === wantedPlan;
}

const PROPERTY_SEARCH_TOKEN_ALIASES = Object.freeze({
  AVE: 'AVENUE', BLVD: 'BOULEVARD', BVD: 'BOULEVARD',
  CCT: 'CIRCUIT', CIR: 'CIRCUIT', CL: 'CLOSE',
  CRES: 'CRESCENT', CR: 'CRESCENT', CT: 'COURT',
  DR: 'DRIVE', ESP: 'ESPLANADE', FWY: 'FREEWAY',
  HWY: 'HIGHWAY', LN: 'LANE', PDE: 'PARADE',
  PKWY: 'PARKWAY', PKY: 'PARKWAY', PL: 'PLACE',
  RD: 'ROAD', ST: 'STREET', TCE: 'TERRACE',
  TRK: 'TRACK', TRL: 'TRAIL'
});

/** Normalize an address into whole-word search tokens without state/postcode noise. */
export function propertySearchTokens(value) {
  let text = String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  text = text.replace(/\bQUEENSLAND\b/g, ' QLD ').replace(/\bAUSTRALIA\b/g, ' ');
  let tokens = text.match(/[A-Z0-9]+(?:-[A-Z0-9]+)?/g) || [];
  tokens = tokens.filter(token => token !== 'QLD');
  if(tokens.length > 2 && /^\d{4}$/.test(tokens[tokens.length - 1])) tokens.pop();
  return tokens.map(token => PROPERTY_SEARCH_TOKEN_ALIASES[token] || token);
}

const addressTokensInOrder = (queryTokens, candidateTokens, allowLastTokenPrefix) => {
  let candidateIndex = 0;
  for(let queryIndex = 0; queryIndex < queryTokens.length; queryIndex += 1){
    const queryToken = queryTokens[queryIndex];
    const allowPrefix = allowLastTokenPrefix
      && queryIndex === queryTokens.length - 1
      && /^[A-Z]{3,}$/.test(queryToken);
    let found = false;
    while(candidateIndex < candidateTokens.length){
      const candidateToken = candidateTokens[candidateIndex];
      candidateIndex += 1;
      if(candidateToken === queryToken || (allowPrefix && candidateToken.startsWith(queryToken))){
        found = true;
        break;
      }
    }
    if(!found) return false;
  }
  return true;
};

/**
 * Rank an address using token boundaries. This prevents house 12 matching 112,
 * while still allowing the final word to be an in-progress suggestion prefix.
 */
export function scorePropertyAddressMatch(query, candidate, { allowLastTokenPrefix = false } = {}) {
  const queryTokens = propertySearchTokens(query);
  const candidateTokens = propertySearchTokens(candidate);
  if(!queryTokens.length || !candidateTokens.length) return 0;
  if(!addressTokensInOrder(queryTokens, candidateTokens, allowLastTokenPrefix)) return 0;

  const queryText = queryTokens.join(' ');
  const candidateText = candidateTokens.join(' ');
  if(queryText === candidateText) return 1000;
  if(candidateText.startsWith(`${queryText} `)) return 850;
  const extraTokens = Math.max(0, candidateTokens.length - queryTokens.length);
  return Math.max(1, 600 - extraTokens * 5);
}

/*
 * Report addresses used to be resolved independently by every council page.
 * Keep the BCC resolution rules here so every report receives the same
 * validation, lot/plan fallback, locality completion, and final formatting.
 */
const REPORT_ADDRESS_LAYER_URL =
  'https://spatial-gis.information.qld.gov.au/arcgis/rest/services/PlanningCadastre/QSCF_LandParcelPropertyFramework/MapServer/0';

const REPORT_FULL_ADDRESS_FIELDS = [
  'FULL_ADDRESS', 'ADDRESS_FULL', 'GNAF_FULL_ADDRESS', 'GNAF_ADDRESS',
  'SITE_ADDRESS', 'PROPERTY_ADDRESS', 'PROP_ADDRESS', 'PRIMARY_ADDRESS',
  'ADDR_FULL', 'ADDR_LABEL', 'ADDRESS', 'STREET_ADDRESS', 'POSTAL_ADDRESS',
  'FULLADDR', 'FULL_ADD', 'FULL_ADDRE', 'SITE_ADDR', 'SITE_ADD', 'PROP_ADD',
  'PROPERTY_ADDR', 'PROPERTY_ADD', 'ADDRESS1', 'ADDRESS_1', 'ADDR1'
];

const REPORT_ADDRESS_PART_FIELDS = {
  unit: ['UNIT_NO', 'UNIT_NUMBER', 'UNIT', 'APARTMENT', 'FLAT', 'SUITE', 'SUB_UNIT', 'APT', 'FLAT_NO', 'UNITNO', 'UNITNUM'],
  numberPrefix: ['HOUSE_PREFIX', 'NUMBER_PREFIX', 'ADDR_NUM_PREFIX', 'NUMBER_PRE', 'NO_PRE', 'HSE_PRE'],
  number: ['HOUSE_NO', 'HOUSE_NUMBER', 'STREET_NO', 'STREET_NUMBER', 'PRIMARY_NO', 'PROPERTY_NO', 'NUMBER', 'HSE_NO', 'HSE_NUM', 'ADDR_NO'],
  numberSuffix: ['HOUSE_SUFFIX', 'NUMBER_SUFFIX', 'ADDR_NUM_SUFFIX', 'NUMBER_SUF', 'NO_SUF', 'HSE_SUF'],
  streetName: ['STREET_NAME', 'ST_NAME', 'ROAD_NAME', 'RD_NAME', 'ADD_STREET_NAME', 'STREET', 'ST_NAM', 'RD_NAM'],
  streetType: ['STREET_TYPE', 'ST_TYPE', 'ROAD_TYPE', 'RD_TYPE', 'ADDR_TYPE', 'ST_TYP', 'RD_TYP'],
  streetSuffix: ['STREET_SUFFIX', 'ST_SUFFIX', 'ROAD_SUFFIX', 'RD_SUFFIX', 'ST_SUF', 'RD_SUF'],
  suburb: ['SUBURB', 'SUBURB_NAME', 'LOCALITY', 'LOCALITY_NAME', 'TOWN', 'CITY', 'SUB_NAME', 'LOCALITY_N'],
  state: ['STATE', 'STATE_ABBR', 'STATE_CODE'],
  postcode: ['POSTCODE', 'POST_CODE', 'ZIP', 'PSTCODE', 'PST_CD']
};

const REPORT_LOT_PLAN_FIELDS = [
  'LOT/PLAN', 'LOT_PLAN', 'LOT_PLAN_NO', 'LOTPLAN', 'LOTPLAN_NO',
  'LOTPLAN_TXT', 'LOT_PLAN_TXT', 'LOT_PLAN_TEXT', 'LOTPLAN_TEXT'
];
const REPORT_LOT_FIELDS = ['LOT', 'LOT_NO', 'LOTNO', 'LOT_NUMBER', 'LOTNUMBER', 'LOT_NUM', 'LOTNUM'];
const REPORT_PLAN_FIELDS = ['PLAN', 'PLAN_', 'PLAN_NO', 'PLANNO', 'PLAN_NUMBER', 'PLANNUMBER', 'PLAN_NUM', 'PLANNUM'];
const REPORT_STREET_TYPE_RX = /\b(?:Alley|Aly|Approach|App|Arcade|Arc|Avenue|Ave|Boulevard|Blvd|Bypass|Byp|Circuit|Cct|Circus|Close|Cl|Concourse|Court|Ct|Crescent|Cres|Drive|Dr|Esplanade|Esp|Expressway|Expy|Freeway|Fwy|Gardens|Gdns|Glen|Grange|Highway|Hwy|Lane|Ln|Mews|Parade|Pde|Parkway|Pky|Place|Pl|Plaza|Plz|Promenade|Quay|Qy|Rise|Road|Rd|Square|Sq|Street|St|Terrace|Tce|Track|Trk|Trail|Trl|View|Vw|Vista|Walk|Wk|Way)\b/i;
const REPORT_STREET_LOCALITY_RX = new RegExp(
  `^(.*${REPORT_STREET_TYPE_RX.source})[,\\s]+(.+)$`,
  'i'
);
const REPORT_STREET_TYPE_ABBREVIATIONS = {
  avenue: 'Ave',
  boulevard: 'Blvd',
  circuit: 'Cct',
  close: 'Cl',
  court: 'Ct',
  crescent: 'Cres',
  drive: 'Dr',
  esplanade: 'Esp',
  grove: 'Gr',
  highway: 'Hwy',
  lane: 'Ln',
  parade: 'Pde',
  place: 'Pl',
  road: 'Rd',
  square: 'Sq',
  street: 'St',
  terrace: 'Tce',
  track: 'Trk',
  trail: 'Trl'
};
const REPORT_STREET_TYPE_END_RX = new RegExp(
  `\\b(${Object.keys(REPORT_STREET_TYPE_ABBREVIATIONS).join('|')})\\b(?=(?:\\s+(?:North|South|East|West|N|S|E|W|NE|NW|SE|SW))?$)`,
  'i'
);

const reportAddressValue = (attributes, fields) => {
  if (!attributes) return null;
  const keys = Object.keys(attributes);
  const keyMap = new Map(keys.map(key => [String(key).toLowerCase(), key]));
  for (const field of fields) {
    const key = Object.prototype.hasOwnProperty.call(attributes, field)
      ? field
      : keyMap.get(String(field).toLowerCase());
    if (key === undefined) continue;
    const value = String(attributes[key] ?? '').trim();
    if (value && !/^(?:null|undefined|n\/?a)$/i.test(value)) return value;
  }
  return null;
};

const joinReportAddressParts = parts => parts
  .filter(value => value !== null && value !== undefined && String(value).trim())
  .map(value => String(value).trim())
  .join(' ')
  .replace(/\s+/g, ' ')
  .trim();

const cleanReportAddressText = value => String(value || '')
  .replace(/[\r\n\t]+/g, ' ')
  .replace(/\s+,/g, ',')
  .replace(/,\s*/g, ', ')
  .replace(/\s+/g, ' ')
  .trim();

const reportAddressTitleCase = value => {
  const text = cleanReportAddressText(value);
  return text
    .replace(/[A-Za-z]+(?:['\u2019][A-Za-z]+)*/g, word => {
      const letters = word.replace(/[^A-Za-z]/g, '');
      if (letters.length < 2 || letters !== letters.toUpperCase()) return word;
      return word
        .toLowerCase()
        .replace(/(^|['\u2019])([a-z])/g, (_match, separator, letter) => `${separator}${letter.toUpperCase()}`);
    })
    .replace(/\b(?:NE|NW|SE|SW|N|S|E|W)\b/gi, direction => direction.toUpperCase());
};

const reportAddressStreetLine = value => reportAddressTitleCase(value).replace(
  REPORT_STREET_TYPE_END_RX,
  streetType => REPORT_STREET_TYPE_ABBREVIATIONS[streetType.toLowerCase()] || streetType
);

export const formatReportAddressText = (value, attributes = {}) => {
  let text = cleanReportAddressText(value)
    .replace(/(?:,\s*)?\b(?:Australia|AUS)\b\s*$/i, '')
    .replace(/\((?:[^)]*\b(?:Regional|City|Shire|Town)\b[^)]*)\)/gi, ' ')
    .replace(/\bQueensland\b/gi, 'QLD');
  text = cleanReportAddressText(text).replace(/(?:,\s*)+$/, '');
  if (!text) return null;

  const attributeSuburb = reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.suburb);
  const attributeState = reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.state) || (attributeSuburb ? 'QLD' : null);
  const attributePostcode = reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.postcode);
  const stateMatch = text.match(/^(.*?)(?:,\s*|\s+)(?:QLD)\s*(?:,\s*|\s+)?(\d{4})?\s*$/i);

  let beforeState = stateMatch ? stateMatch[1].replace(/(?:,\s*)+$/, '').trim() : text;
  let state = stateMatch ? 'QLD' : null;
  let postcode = stateMatch?.[2] || null;
  let streetLine = beforeState;
  let locality = null;

  if (attributeSuburb) {
    const escapedSuburb = attributeSuburb.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const suburbMatch = beforeState.match(new RegExp(`^(.*?)(?:,\\s*|\\s+)(${escapedSuburb})$`, 'i'));
    if (suburbMatch) {
      streetLine = suburbMatch[1].replace(/(?:,\s*)+$/, '').trim();
      locality = suburbMatch[2];
    }
  }

  if (!locality) {
    const commaIndex = beforeState.lastIndexOf(',');
    if (commaIndex >= 0) {
      streetLine = beforeState.slice(0, commaIndex).trim();
      locality = beforeState.slice(commaIndex + 1).trim();
    } else if (stateMatch) {
      const streetLocalityMatch = beforeState.match(REPORT_STREET_LOCALITY_RX);
      if (streetLocalityMatch) {
        streetLine = streetLocalityMatch[1].trim();
        locality = streetLocalityMatch[2].trim();
      }
    }
  }

  if (locality && attributeSuburb && locality.toUpperCase() === attributeSuburb.toUpperCase()) {
    locality = attributeSuburb;
  }
  if (locality) {
    state = state || attributeState;
    postcode = postcode || attributePostcode;
  }

  const formattedStreet = reportAddressStreetLine(streetLine);
  const formattedLocality = locality ? reportAddressTitleCase(locality) : null;
  const statePostcode = [state?.toUpperCase(), postcode]
    .filter(Boolean)
    .join(' ');
  const localityTail = [formattedLocality, statePostcode]
    .filter(Boolean)
    .join(' ');
  const separator = formattedLocality ? ', ' : (localityTail ? ' ' : '');
  return cleanReportAddressText(`${formattedStreet}${separator}${localityTail}`) || null;
};

const isCadastralReportAddress = value => {
  const text = cleanReportAddressText(value);
  return /\bLOT\s*[A-Z0-9.-]+\s+(?:ON\s+)?[A-Z]{1,4}\s*\d{2,}\b/i.test(text)
    || /\b[A-Z0-9.-]+\s*\/\s*[A-Z]{1,4}\s*\d{2,}\b/i.test(text)
    || /^\s*[A-Z0-9.-]+\s*[A-Z]{1,4}\s*\d{3,}\s*$/i.test(text);
};

export const isLikelyReportStreetAddress = value => {
  const text = cleanReportAddressText(value);
  if (!text || isCadastralReportAddress(text)) return false;
  const hasNumberAndName = /\b\d{1,5}[A-Za-z]?(?:\s*(?:-|\u2013)\s*\d{1,5}[A-Za-z]?)?\s+[A-Za-z][A-Za-z\s.'-]{1,}/i.test(text);
  const hasUnit = /\b(?:Unit|U|Shop|Suite|Level|Lvl|Apt|Apartment|Flat)\s*\d+[A-Za-z]?\s*\/\s*\d{1,5}/i.test(text);
  const hasLocality = /,\s*[A-Za-z][A-Za-z\s.'-]+(?:\s+(?:QLD|Queensland))?(?:\s+\d{4})?/i.test(text);
  return (hasNumberAndName && (REPORT_STREET_TYPE_RX.test(text) || hasLocality))
    || (hasUnit && (REPORT_STREET_TYPE_RX.test(text) || hasNumberAndName));
};

export const buildReportAddressFromParts = attributes => {
  const unit = reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.unit);
  const number = joinReportAddressParts([
    reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.numberPrefix),
    reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.number),
    reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.numberSuffix)
  ]);
  const street = joinReportAddressParts([
    reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.streetName),
    reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.streetType),
    reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.streetSuffix)
  ]);
  const locality = joinReportAddressParts([
    reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.suburb),
    reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.state) || 'QLD',
    reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.postcode)
  ]);
  const streetLine = joinReportAddressParts([unit ? `${unit}/` : null, number, street]);
  return formatReportAddressText(`${streetLine}${locality ? `, ${locality}` : ''}`, attributes);
};

export const parseReportAddress = attributes => {
  if (!attributes) return null;
  const fullAddress = reportAddressValue(attributes, REPORT_FULL_ADDRESS_FIELDS);
  if (isLikelyReportStreetAddress(fullAddress)) return formatReportAddressText(fullAddress, attributes);
  const builtAddress = buildReportAddressFromParts(attributes);
  if (isLikelyReportStreetAddress(builtAddress)) return builtAddress;
  for (const value of Object.values(attributes)) {
    if (isLikelyReportStreetAddress(value)) return formatReportAddressText(value, attributes);
  }
  return null;
};

export const ensureReportAddressLocality = (address, attributes = {}) => {
  let cleanAddress = cleanReportAddressText(address);
  if (!cleanAddress) return null;
  const suburb = reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.suburb);
  if (!suburb) return cleanAddress;
  const state = reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.state) || 'QLD';
  const postcode = reportAddressValue(attributes, REPORT_ADDRESS_PART_FIELDS.postcode);
  const normalise = value => String(value || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  if (normalise(cleanAddress).includes(normalise(suburb))) return formatReportAddressText(cleanAddress, attributes);
  const escapedPostcode = postcode ? String(postcode).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
  const stateTail = new RegExp(`(?:,\\s*)?(?:QLD|Queensland)\\s*${escapedPostcode ? `\\b${escapedPostcode}\\b` : ''}\\s*$`, 'i');
  const locality = `${suburb} ${state}${postcode ? ` ${postcode}` : ''}`;
  cleanAddress = stateTail.test(cleanAddress)
    ? cleanAddress.replace(stateTail, `, ${locality}`)
    : `${cleanAddress}, ${locality}`;
  return formatReportAddressText(cleanAddress, attributes);
};

export const formatReportAddress = (address, attributes = {}) => {
  const completedAddress = ensureReportAddressLocality(address, attributes);
  const formattedAddress = formatReportAddressText(completedAddress, attributes);
  return isLikelyReportStreetAddress(formattedAddress) ? formattedAddress : null;
};

export function formatPropertyReportTitle({ address, lot, council }) {
  const lotNumber = String(lot || '').trim();
  const lotLabel = lotNumber && lotNumber !== '--'
    ? [`Lot ${lotNumber}`, council].filter(Boolean).join(', ')
    : '';
  const subject = (formatReportAddress(address) || lotLabel || 'Property Report')
    .replace(/\s*\/\s*/g, '-')
    .replace(/[\\:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[.\s]+$/g, '');
  return `Lot Companion - ${subject}`;
}

const reportLotPlan = attributes => {
  const combined = reportAddressValue(attributes, REPORT_LOT_PLAN_FIELDS);
  if (combined) {
    const slashed = combined.match(/^\s*([0-9]+[A-Za-z]?)\s*\/\s*([A-Za-z]{1,4}\s*\d+)\s*$/);
    if (slashed) return { lot: slashed[1], plan: slashed[2].replace(/\s+/g, '') };
    const compact = combined.replace(/[^A-Za-z0-9]/g, '').match(/^([0-9]+[A-Za-z]?)([A-Za-z]{1,4}\d+)$/);
    if (compact) return { lot: compact[1], plan: compact[2] };
  }
  const lot = reportAddressValue(attributes, REPORT_LOT_FIELDS);
  const plan = reportAddressValue(attributes, REPORT_PLAN_FIELDS);
  return lot && plan ? { lot, plan: plan.replace(/\s+/g, '') } : null;
};

const escapeReportAddressSql = value => String(value || '').replace(/'/g, "''");

export async function queryReportAddressByLotPlan(parcelFeature, { fetchImpl = globalThis.fetch, timeoutMs = 5000 } = {}) {
  if (typeof fetchImpl !== 'function') return null;
  const attributes = parcelFeature?.attributes || parcelFeature || {};
  const lotPlan = reportLotPlan(attributes);
  if (!lotPlan) return null;
  const lot = escapeReportAddressSql(lotPlan.lot);
  const plan = escapeReportAddressSql(lotPlan.plan);
  const compact = escapeReportAddressSql(`${lotPlan.lot}${lotPlan.plan}`);
  const slashed = escapeReportAddressSql(`${lotPlan.lot}/${lotPlan.plan}`);
  const body = new URLSearchParams({
    f: 'json',
    where: `lotplan='${compact}' OR lotplan='${slashed}' OR (lot='${lot}' AND plan='${plan}')`,
    outFields: '*',
    returnGeometry: 'false',
    resultRecordCount: '20'
  });
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const response = await fetchImpl(`${REPORT_ADDRESS_LAYER_URL}/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: controller?.signal
    });
    if (!response?.ok) return null;
    const payload = await response.json();
    const addresses = (payload?.features || [])
      .map(feature => parseReportAddress(feature?.attributes || {}))
      .filter(Boolean)
      .sort((left, right) => left.length - right.length || left.localeCompare(right));
    return addresses[0] || null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const reportAddressFromGeocoderResult = result => {
  if (typeof result === 'string') return result;
  const candidates = [
    result?.attributes?.LongLabel,
    result?.attributes?.Match_addr,
    result?.attributes?.ShortLabel,
    result?.attributes?.Address,
    result?.address
  ];
  return candidates.find(isLikelyReportStreetAddress) || null;
};

export async function resolvePropertyReportAddress({
  geometry,
  parcelFeature,
  hintAddress,
  hintPoint,
  scanAddressLayers,
  reverseGeocode,
  fetchImpl
} = {}) {
  const attributes = parcelFeature?.attributes || {};
  let address = parseReportAddress(attributes);

  if (isLikelyReportStreetAddress(hintAddress)) {
    address = cleanReportAddressText(hintAddress);
  }
  if (!isLikelyReportStreetAddress(address)) {
    try { address = await queryReportAddressByLotPlan(parcelFeature, { fetchImpl }); } catch {}
  }
  if (!isLikelyReportStreetAddress(address) && typeof scanAddressLayers === 'function') {
    try {
      const layerResult = await scanAddressLayers(geometry, hintPoint);
      const layerCandidates = Array.isArray(layerResult) ? layerResult : [layerResult];
      address = layerCandidates.map(item => item?.address || item?.addr || item).find(isLikelyReportStreetAddress) || address;
    } catch {}
  }
  if (!isLikelyReportStreetAddress(address) && typeof reverseGeocode === 'function') {
    try {
      const point = hintPoint || geometry?.centroid || geometry?.extent?.center || geometry;
      address = reportAddressFromGeocoderResult(await reverseGeocode(point)) || address;
    } catch {}
  }
  if (!isLikelyReportStreetAddress(address)) address = buildReportAddressFromParts(attributes);
  return formatReportAddress(address, attributes) || 'Address unavailable';
}

const installReportCompletionAnimation = () => {
  const status = $('rptStatus');
  const message = $('rptMsg');
  if (!status || !message || typeof MutationObserver === 'undefined') return;

  const svgNamespace = 'http://www.w3.org/2000/svg';
  const checkmark = document.createElementNS(svgNamespace, 'svg');
  checkmark.setAttribute('class', 'checkmark');
  checkmark.setAttribute('viewBox', '0 0 52 52');
  checkmark.setAttribute('aria-hidden', 'true');

  const circle = document.createElementNS(svgNamespace, 'circle');
  circle.setAttribute('class', 'checkmark__circle');
  circle.setAttribute('cx', '26');
  circle.setAttribute('cy', '26');
  circle.setAttribute('r', '25');
  circle.setAttribute('fill', 'none');

  const tick = document.createElementNS(svgNamespace, 'path');
  tick.setAttribute('class', 'checkmark__check');
  tick.setAttribute('fill', 'none');
  tick.setAttribute('d', 'M14.1 27.2l7.1 7.2 16.7-16.8');

  checkmark.append(circle, tick);
  status.insertBefore(checkmark, message);

  const actions = $('rptActions');
  const overlay = $('rptOverlay');
  const update = () => {
    const reportIsReady = message.textContent.trim().toLowerCase() === 'report ready';
    const readyActionIsVisible = !actions || actions.style.display !== 'none';
    status.classList.toggle('is-complete', reportIsReady && readyActionIsVisible);
  };

  const observer = new MutationObserver(update);
  observer.observe(message, { childList: true, characterData: true, subtree: true });
  if (actions) observer.observe(actions, { attributes: true, attributeFilter: ['style'] });
  if (overlay) observer.observe(overlay, { attributes: true, attributeFilter: ['style'] });
  update();
};

installReportCompletionAnimation();

export const backgroundFactor = () =>
  document?.visibilityState === 'hidden' ? 3 : 1;

export const raf = () =>
  new Promise(resolve => {
    if (document?.visibilityState === 'hidden') {
      setTimeout(resolve, 50);
    } else {
      requestAnimationFrame(() => resolve());
    }
  });

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export const slug = value =>
  String(value || 'overlay')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const htmlEsc = value =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const REPORT_MAP_SCALE = 1000;
export const REPORT_MAP_SCALE_INCREMENT = 1000;

export const roundUpReportMapScale = scale => {
  const fittedScale = Number(scale);
  if (!Number.isFinite(fittedScale) || fittedScale <= 0) return REPORT_MAP_SCALE;
  return Math.max(
    REPORT_MAP_SCALE,
    Math.ceil((fittedScale - 0.01) / REPORT_MAP_SCALE_INCREMENT) * REPORT_MAP_SCALE_INCREMENT
  );
};

export const roundReportMapScale = scale => {
  const fittedScale = Number(scale);
  if (!Number.isFinite(fittedScale) || fittedScale <= 0) return REPORT_MAP_SCALE;
  return Math.max(
    REPORT_MAP_SCALE,
    Math.round(fittedScale / REPORT_MAP_SCALE_INCREMENT) * REPORT_MAP_SCALE_INCREMENT
  );
};

export const getReportMapScale = view => roundReportMapScale(view?.scale);

export const reportMapScaleText = (scale = REPORT_MAP_SCALE) =>
  `Scale 1:${roundReportMapScale(scale).toLocaleString('en-AU')}`;

const extentSpan = (extent, axis) => {
  const direct = Number(extent?.[axis === 'x' ? 'width' : 'height']);
  if (Number.isFinite(direct) && direct > 0) return direct;
  const min = Number(extent?.[`${axis}min`]);
  const max = Number(extent?.[`${axis}max`]);
  return Number.isFinite(min) && Number.isFinite(max) ? Math.abs(max - min) : 0;
};

export const estimateReportMapScale = (view, target) => {
  const currentScale = Number(view?.scale);
  const currentExtent = view?.extent;
  const targetExtent = target?.extent || target;
  if (!Number.isFinite(currentScale) || currentScale <= 0 || !currentExtent || !targetExtent) return 0;

  const currentWkid = currentExtent?.spatialReference?.latestWkid || currentExtent?.spatialReference?.wkid;
  const targetWkid = targetExtent?.spatialReference?.latestWkid || targetExtent?.spatialReference?.wkid;
  if (currentWkid && targetWkid && currentWkid !== targetWkid) return 0;

  const currentWidth = extentSpan(currentExtent, 'x');
  const currentHeight = extentSpan(currentExtent, 'y');
  const targetWidth = extentSpan(targetExtent, 'x');
  const targetHeight = extentSpan(targetExtent, 'y');
  const widthRatio = currentWidth > 0 ? targetWidth / currentWidth : 0;
  const heightRatio = currentHeight > 0 ? targetHeight / currentHeight : 0;
  const fitRatio = Math.max(widthRatio, heightRatio);
  return Number.isFinite(fitRatio) && fitRatio > 0 ? currentScale * fitRatio : 0;
};

export const reportTargetFitsView = (view, target) => {
  const viewExtent = view?.extent;
  const targetExtent = target?.extent || target;
  if (!viewExtent || !targetExtent) return null;
  const viewWkid = viewExtent?.spatialReference?.latestWkid || viewExtent?.spatialReference?.wkid;
  const targetWkid = targetExtent?.spatialReference?.latestWkid || targetExtent?.spatialReference?.wkid;
  if (viewWkid && targetWkid && viewWkid !== targetWkid) return null;
  const values = [
    Number(viewExtent.xmin), Number(viewExtent.ymin), Number(viewExtent.xmax), Number(viewExtent.ymax),
    Number(targetExtent.xmin), Number(targetExtent.ymin), Number(targetExtent.xmax), Number(targetExtent.ymax)
  ];
  if (!values.every(Number.isFinite)) return null;
  const tolerance = Math.max(extentSpan(targetExtent, 'x'), extentSpan(targetExtent, 'y'), 1) * 1e-7;
  return targetExtent.xmin >= viewExtent.xmin - tolerance
    && targetExtent.xmax <= viewExtent.xmax + tolerance
    && targetExtent.ymin >= viewExtent.ymin - tolerance
    && targetExtent.ymax <= viewExtent.ymax + tolerance;
};

const DEVELOPMENT_APPLICATION_PORTALS = Object.freeze([
  { match: /brisbane/i, url: 'https://developmenti.brisbane.qld.gov.au/Home/', developmentI: true },
  { match: /fraser\s+coast/i, url: 'https://pdonline.frasercoast.qld.gov.au/' },
  { match: /gold\s+coast/i, url: 'https://developmenti.goldcoast.qld.gov.au/Home/', developmentI: true },
  { match: /gympie/i, url: 'https://daonline.gympie.qld.gov.au/Home/Index' },
  { match: /ipswich/i, url: 'https://developmenti.ipswich.qld.gov.au/Home/', developmentI: true },
  { match: /logan/i, url: 'https://devet.loganhub.com.au/' },
  { match: /moreton\s+bay/i, url: 'https://www.moretonbay.qld.gov.au/Services/Building-Development/DA-Tracker' },
  { match: /noosa/i, url: 'https://www.noosa.qld.gov.au/Planning-and-Development/Development-tools-and-guidelines/Planning-online' },
  { match: /redland/i, url: 'https://developmenti.redland.qld.gov.au/Home/', developmentI: true },
  { match: /sunshine\s+coast/i, url: 'https://developmenti.sunshinecoast.qld.gov.au/Home/', developmentI: true },
  { match: /southern\s+downs/i, url: 'https://www.sdrc.qld.gov.au/payments-services/online-services/development-application-tracking-service' },
  { match: /scenic\s+rim/i, url: 'https://www.scenicrim.qld.gov.au/Planning-and-Permits/Development-Assessment' },
  { match: /toowoomba/i, url: 'https://developmenti.tr.qld.gov.au/Home/', developmentI: true }
]);

export const buildDevelopmentApplicationSearchUrl = ({ council, address, lot } = {}) => {
  const portal = DEVELOPMENT_APPLICATION_PORTALS.find(item => item.match.test(String(council || '')));
  if (!portal) return null;
  if (!portal.developmentI) return portal.url;
  const cleanAddress = String(address || '').trim();
  const cleanLot = String(lot || '').trim();
  const searchText = cleanAddress && cleanAddress !== '--'
    ? cleanAddress
    : (cleanLot && cleanLot !== '--' ? cleanLot : '');
  const url = new URL(portal.url);
  if (searchText) url.searchParams.set('searchText', searchText);
  url.searchParams.set('from', 'lotwise');
  return url.href;
};

export const applyReportMapScale = async (view, geom, waitForIdle, fitTarget) => {
  if (!view) return REPORT_MAP_SCALE;
  // Scale to the lot itself. Council framing buffers are useful for context, but
  // must not force a parcel that fits at 1:3,000 out to 1:4,000.
  const fittedTarget = geom?.extent || geom || fitTarget || view.extent;
  const estimatedFitScale = estimateReportMapScale(view, fittedTarget);
  if (fittedTarget) {
    try {
      await view.goTo(fittedTarget, { animate: false });
    } catch {}
    if (typeof waitForIdle === 'function') {
      try {
        await waitForIdle(260);
      } catch {}
    }
  }

  const fittedScale = Math.max(Number(view.scale) || 0, estimatedFitScale);
  let reportScale = roundReportMapScale(fittedScale);
  const target = fittedTarget?.center || geom?.centroid || geom?.extent?.center || geom || view.center;
  try {
    await view.goTo({ target, scale: reportScale }, { animate: false });
  } catch {
    try {
      view.scale = reportScale;
    } catch {}
  }
  if (typeof waitForIdle === 'function') {
    try {
      await waitForIdle(260);
    } catch {}
  }

  const fitsAtClosestScale = reportTargetFitsView(view, fittedTarget);
  if (fitsAtClosestScale === false) {
    reportScale += REPORT_MAP_SCALE_INCREMENT;
    try {
      await view.goTo({ target, scale: reportScale }, { animate: false });
    } catch {
      try {
        view.scale = reportScale;
      } catch {}
    }
    if (typeof waitForIdle === 'function') {
      try {
        await waitForIdle(260);
      } catch {}
    }
  } else if (fitsAtClosestScale === null && reportScale < fittedScale) {
    reportScale = roundUpReportMapScale(fittedScale);
    try {
      await view.goTo({ target, scale: reportScale }, { animate: false });
    } catch {
      try {
        view.scale = reportScale;
      } catch {}
    }
  }
  return reportScale;
};

const settleBasemapChange = async view => {
  try {
    await view?.map?.basemap?.load?.();
  } catch {}
  let stableChecks = 0;
  for (let attempt = 0; attempt < 80 && stableChecks < 4; attempt += 1) {
    if (view?.updating === false) stableChecks += 1;
    else stableChecks = 0;
    await sleep(50);
  }
  await sleep(200);
};

export const withSatelliteBasemap = async (view, capture) => {
  const map = view?.map;
  const previous = map?.basemap;
  try {
    if (map) {
      map.basemap = 'satellite';
      await settleBasemapChange(view);
    }
    return await capture();
  } finally {
    if (map && previous) {
      try {
        map.basemap = previous;
      } catch {}
      // Do not let overlay screenshots start while satellite tiles are still
      // displayed from the main report image.
      await settleBasemapChange(view);
    }
  }
};

export const isQueenslandFfdiLayer = node => {
  if (!node) return false;
  const text = [node.id, node.title, node.url, node.portalItem?.title]
    .filter(Boolean)
    .join(' ');
  return /(?:\bffdi\b|forest\s+fire\s+danger\s+index|fire\s+danger\s+index|Redi\/FFDI_h20\/MapServer)/i.test(text);
};

const operationalLayers = node => {
  const collection = node?.layers;
  if (!collection) return [];
  try {
    if (typeof collection.toArray === 'function') return collection.toArray();
    if (Array.isArray(collection)) return [...collection];
    const layers = [];
    if (typeof collection.forEach === 'function') collection.forEach(layer => layers.push(layer));
    return layers;
  } catch {
    return [];
  }
};

const planningSchemeTitle = title => /^\s*planning\s+scheme\s*$/i.test(String(title || ''));

const layerListTopLevelCategory = layer => {
  const title = String(layer?.title || '').trim();
  if (isQueenslandStateBushfireLayer(layer)) return 'state-bushfire';
  if (isQueenslandStateHeritageLayer(layer)) return 'state-heritage';
  if (/\b(?:utilit(?:y|ies|es)|utilis(?:e|es))\b/i.test(title)) return 'utilities';
  if (/\bzoning\b/i.test(title) || /^zones?$/i.test(title)) return 'zoning';
  if (/\bprecincts?\b/i.test(title)) return 'precinct';
  return null;
};

const hiddenOperationalLayer = layer => {
  if (!layer || layer.type === 'graphics' || layer.listMode === 'hide') return true;
  const text = [layer.title, layer.id, layer.url].filter(Boolean).join(' ');
  return /do\s+not\s+(?:touch|toggle)|property[\s_-]*boundar|parcel[\s_-]*boundar|\bcadast(?:re|ral)\b|\bdcdb\b|\baddresses?\b/i.test(text);
};

const removeLayerFromOperationalParent = (parent, layer) => {
  try {
    if (typeof parent?.remove === 'function') parent.remove(layer);
    else if (typeof parent?.layers?.remove === 'function') parent.layers.remove(layer);
    else if (typeof parent?.sublayers?.remove === 'function') parent.sublayers.remove(layer);
  } catch {}
};

const suppressQueenslandFfdiLayers = root => {
  const visit = (node, parent = null) => {
    if (!node) return;
    if (isQueenslandFfdiLayer(node)) {
      try { node.visible = false; } catch {}
      try { node.listMode = 'hide'; } catch {}
      if (parent) removeLayerFromOperationalParent(parent, node);
      return;
    }
    for (const key of ['layers', 'sublayers']) {
      const collection = node[key];
      if (!collection) continue;
      let children = [];
      try {
        if (typeof collection.toArray === 'function') children = collection.toArray();
        else if (Array.isArray(collection)) children = [...collection];
        else if (typeof collection.forEach === 'function') collection.forEach(child => children.push(child));
      } catch {}
      children.forEach(child => visit(child, node));
    }
  };
  visit(root);
};

/**
 * Keeps the public layer list consistent across council maps. Planning overlays
 * live in one expandable group; statewide bushfire, Utilities, Zoning and
 * Precincts stay at root.
 * Hidden parcel/address/system layers are deliberately left where they are.
 */
export const organizePlanningSchemeLayers = (map, GroupLayer) => {
  if (!map?.layers || typeof GroupLayer !== 'function') return null;
  suppressQueenslandFfdiLayers(map);

  let roots = operationalLayers(map);
  let group = roots.find(layer => layer?.type === 'group' && planningSchemeTitle(layer.title)) || null;
  const ungroupedPlanningLayers = roots.filter(layer => layer !== group && planningSchemeTitle(layer?.title));

  if (!group) {
    // Let a portal-backed WebMap finish hydrating first so its authored
    // Planning Scheme group can be reused instead of creating a duplicate.
    if (map.portalItem && map.loadStatus !== 'loaded') return null;
    try {
      group = new GroupLayer({
        id: 'lotwise-planning-scheme',
        title: 'Planning Scheme',
        visible: false,
        listMode: 'show',
        visibilityMode: 'independent'
      });
      map.add(group);
    } catch {
      return null;
    }
  }

  try { group.title = 'Planning Scheme'; } catch {}
  try { group.listMode = 'show'; } catch {}
  try { group.visibilityMode = 'independent'; } catch {}

  // Some portal maps expose Planning Scheme as a MapImageLayer rather than a
  // group. Wrap that service so additional state/local overlays can sit beside it.
  for (const layer of ungroupedPlanningLayers) {
    removeLayerFromOperationalParent(map, layer);
    try { layer.title = 'Planning Scheme Overlays'; } catch {}
    try { group.add(layer); } catch {}
  }

  // Correct portal maps that have one of the three requested root categories
  // nested directly within their Planning Scheme group.
  const promoteRootCategories = parent => {
    for (const child of operationalLayers(parent)) {
      if (layerListTopLevelCategory(child)) {
        removeLayerFromOperationalParent(parent, child);
        try { map.add(child); } catch {}
      } else if (child?.type === 'group') {
        promoteRootCategories(child);
      }
    }
  };
  promoteRootCategories(group);

  roots = operationalLayers(map);
  for (const layer of roots) {
    if (layer === group || planningSchemeTitle(layer?.title)) continue;
    if (layerListTopLevelCategory(layer) || hiddenOperationalLayer(layer)) continue;
    removeLayerFromOperationalParent(map, layer);
    try { group.add(layer); } catch {}
  }

  return group;
};

export const QUEENSLAND_STATE_BUSHFIRE_LAYER_URL =
  'https://services1.arcgis.com/vkTwD8kHw2woKBqV/arcgis/rest/services/WOS_PIB/FeatureServer/0';
const queenslandStateBushfireLayers = new WeakMap();

export const isQueenslandStateBushfireLayer = node => {
  if (!node) return false;
  const text = [node.id, node.title, node.url, node.portalItem?.title]
    .filter(Boolean)
    .join(' ');
  return /(?:lotwise-qld-state-bushfire|bushfire[^\n]*\b(?:queensland|state|spp)\b|\b(?:queensland|state|spp)\b[^\n]*bushfire|SPP\/SPP_Data\/MapServer(?:\/77)?\b|Hosted\/BPA\/FeatureServer\/0\b)/i.test(text);
};

const isCanonicalQueenslandStateBushfireLayer = node => {
  const text = [node?.id, node?.url].filter(Boolean).join(' ');
  return /(?:lotwise-qld-state-bushfire|Hosted\/BPA\/FeatureServer\/0\b)/i.test(text);
};

const findQueenslandStateBushfireLayer = root => {
  let match = null;
  const seen = new Set();
  const visit = node => {
    if (!node || match || seen.has(node)) return;
    seen.add(node);
    if (node !== root && isCanonicalQueenslandStateBushfireLayer(node)) {
      match = node;
      return;
    }
    for (const key of ['layers', 'sublayers']) {
      const collection = node[key];
      if (!collection) continue;
      try {
        const children = typeof collection.toArray === 'function'
          ? collection.toArray()
          : (Array.isArray(collection) ? collection : [...collection]);
        children.forEach(visit);
      } catch {}
    }
  };
  visit(root);
  return match;
};

/**
 * Adds the same Queensland bushfire-prone-area layer used by the Moreton Bay
 * report when a council map does not already provide its own state layer.
 */
export const ensureQueenslandStateBushfireLayer = (map, FeatureLayer) => {
  if (!map || typeof FeatureLayer !== 'function') return null;
  let layer = queenslandStateBushfireLayers.get(map) || findQueenslandStateBushfireLayer(map);
  if (!layer) {
    try {
      layer = new FeatureLayer({
        id: 'lotwise-qld-state-bushfire',
        url: QUEENSLAND_STATE_BUSHFIRE_LAYER_URL,
        title: 'Bushfire - Queensland State Mapping',
        listMode: 'show',
        visible: false,
        opacity: 0.62,
        minScale: 0,
        maxScale: 0,
        outFields: ['fid', 'class'],
        popupEnabled: false
      });
      if (typeof map.add === 'function') map.add(layer);
      else if (typeof map.layers?.add === 'function') map.layers.add(layer);
    } catch {
      return null;
    }
    queenslandStateBushfireLayers.set(map, layer);
  }
  try { layer.title = 'Bushfire - Queensland State Mapping'; } catch {}
  try { layer.listMode = 'show'; } catch {}
  try { layer.visible = false; } catch {}
  try { layer.opacity = 0.62; } catch {}
  try { layer.minScale = 0; layer.maxScale = 0; } catch {}
  return layer;
};

/** Attach the statewide bushfire overlay after each council map is ready. */
export const scheduleQueenslandStateBushfireLayer = (resolveMap, FeatureLayer) => {
  const attach = () => {
    try {
      const map = typeof resolveMap === 'function' ? resolveMap() : resolveMap;
      if (map?.layers) ensureQueenslandStateBushfireLayer(map, FeatureLayer);
    } catch {}
  };
  [0, 400, 1200, 3500].forEach(delay => setTimeout(attach, delay));
  return attach;
};

export const QUEENSLAND_STATE_HERITAGE_LAYER_URL =
  'https://spatial-gis.information.qld.gov.au/arcgis/rest/services/Environment/EnvironmentallySensitiveAreasCategoryB/MapServer/270';
export const QUEENSLAND_STATE_HERITAGE_REPORT_TITLE = 'State Heritage - Queensland State Mapping';
const queenslandStateHeritageLayers = new WeakMap();

export const isQueenslandStateHeritageLayer = node => {
  if (!node) return false;
  const text = [node.id, node.title, node.url, node.portalItem?.title]
    .filter(Boolean)
    .join(' ');
  return /(?:lotwise-qld-state-heritage|EnvironmentallySensitiveAreasCategoryB\/MapServer\/270\b)/i.test(text);
};

const findQueenslandStateHeritageLayer = root => {
  let match = null;
  const seen = new Set();
  const visit = node => {
    if (!node || match || seen.has(node)) return;
    seen.add(node);
    if (node !== root && isQueenslandStateHeritageLayer(node)) {
      match = node;
      return;
    }
    for (const key of ['layers', 'sublayers']) {
      const collection = node[key];
      if (!collection) continue;
      try {
        const children = typeof collection.toArray === 'function'
          ? collection.toArray()
          : (Array.isArray(collection) ? collection : [...collection]);
        children.forEach(visit);
      } catch {}
    }
  };
  visit(root);
  return match;
};

/** Add the authoritative Queensland Heritage Register boundary overlay. */
export const ensureQueenslandStateHeritageLayer = (map, FeatureLayer) => {
  if (!map || typeof FeatureLayer !== 'function') return null;
  let layer = queenslandStateHeritageLayers.get(map) || findQueenslandStateHeritageLayer(map);
  if (!layer) {
    try {
      layer = new FeatureLayer({
        id: 'lotwise-qld-state-heritage',
        url: QUEENSLAND_STATE_HERITAGE_LAYER_URL,
        title: QUEENSLAND_STATE_HERITAGE_REPORT_TITLE,
        listMode: 'show',
        visible: false,
        opacity: 0.72,
        minScale: 0,
        maxScale: 0,
        outFields: ['objectid', 'place_id', 'placename', 'status', 'entrydate'],
        popupEnabled: true,
        popupTemplate: {
          title: '{placename}',
          content: [{
            type: 'fields',
            fieldInfos: [
              { fieldName: 'place_id', label: 'Queensland Heritage Register ID' },
              { fieldName: 'status', label: 'Status' },
              { fieldName: 'entrydate', label: 'Entry date', format: { dateFormat: 'short-date' } }
            ]
          }]
        }
      });
      if (typeof map.add === 'function') map.add(layer);
      else if (typeof map.layers?.add === 'function') map.layers.add(layer);
    } catch {
      return null;
    }
    queenslandStateHeritageLayers.set(map, layer);
  }
  try { layer.title = QUEENSLAND_STATE_HERITAGE_REPORT_TITLE; } catch {}
  try { layer.listMode = 'show'; } catch {}
  try { layer.visible = false; } catch {}
  try { layer.opacity = 0.72; } catch {}
  try { layer.minScale = 0; layer.maxScale = 0; } catch {}
  return layer;
};

/** Attach the statewide heritage overlay after each council map is ready. */
export const scheduleQueenslandStateHeritageLayer = (resolveMap, FeatureLayer) => {
  const attach = () => {
    try {
      const map = typeof resolveMap === 'function' ? resolveMap() : resolveMap;
      if (map?.layers) ensureQueenslandStateHeritageLayer(map, FeatureLayer);
    } catch {}
  };
  [0, 400, 1200, 3500].forEach(delay => setTimeout(attach, delay));
  return attach;
};

/**
 * Add State Heritage to a report only when the selected lot intersects the
 * Queensland Heritage Register. Existing auto-collected copies are removed so
 * the strict lot-intersection result is the single source of truth.
 */
export async function addTriggeredStateHeritageReportSection({
  shots,
  map,
  FeatureLayer,
  geometry,
  screenshotFor,
  baseShot
} = {}) {
  if (!Array.isArray(shots)) return false;

  const titleKey = QUEENSLAND_STATE_HERITAGE_REPORT_TITLE.toLowerCase();
  for (let index = shots.length - 1; index >= 0; index -= 1) {
    if (String(shots[index]?.title || '').trim().toLowerCase() === titleKey) shots.splice(index, 1);
  }

  const layer = ensureQueenslandStateHeritageLayer(map, FeatureLayer);
  if (!layer || !geometry || typeof screenshotFor !== 'function') return false;

  try {
    if (typeof layer.load === 'function') {
      let timer = null;
      try {
        await Promise.race([
          Promise.resolve(layer.load()),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('state heritage layer load timed out')), 8000);
          })
        ]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    const hits = await queryStrictOverlayFeatureHits(layer, geometry, { timeoutMs: 10000 });
    const hitCount = Math.max(hits.ids?.length || 0, hits.features?.length || 0);
    if (!hitCount) return false;

    const placeNames = [...new Set((hits.features || [])
      .map(feature => String(feature?.attributes?.placename || '').trim())
      .filter(Boolean))];
    const note = placeNames.length
      ? `Queensland Heritage Register: ${placeNames.join(', ')}`
      : 'The selected lot intersects the Queensland Heritage Register.';
    const shot = await screenshotFor(
      [layer],
      QUEENSLAND_STATE_HERITAGE_REPORT_TITLE,
      geometry,
      true,
      { forceAllVisible: true, legendStrictLotIntersection: true }
    );

    if (shot) {
      shot.count = Math.max(Number(shot.count) || 0, hitCount);
      shot.note = note;
      shots.push(shot);
    } else if (baseShot?.dataUrl) {
      shots.push({
        title: QUEENSLAND_STATE_HERITAGE_REPORT_TITLE,
        id: `rpt-${slug(QUEENSLAND_STATE_HERITAGE_REPORT_TITLE)}`,
        dataUrl: baseShot.dataUrl,
        scaleText: baseShot.scaleText,
        legendHTML: '',
        count: hitCount,
        note: `${note} The overlay image was unavailable.`,
        overlayLayers: [QUEENSLAND_STATE_HERITAGE_REPORT_TITLE]
      });
    }
    return true;
  } catch (error) {
    try { console.warn('State heritage report check failed:', error); } catch {}
    return false;
  }
}

// Transport-noise layers are authored differently by each council. Some use a
// descriptive title while others expose only codes such as TNC_SM3. Keep the
// matching and traversal in one place so reports do not depend on a particular
// portal item's naming or nesting convention.
const TRANSPORT_NOISE_CORRIDOR_PATTERN = /(?:\btransport[\s_-]*noise[\s_-]*corridors?\b|\bnoise[\s_-]*corridors?\b|\bstate[\s_-]*designated[\s_-]*noise\b|\bstate.*road.*noise\b|\broad.*traffic.*noise\b|\btmr.*noise\b|\bacoustic.*corridor\b|\bqdc\s*(?:mp\s*)?4\.4\s*noise\b|\bmp\s*4\.4\s*noise\b|\btnc(?:\b|[_-]))/i;
const STATE_TRANSPORT_NOISE_CORRIDOR_PATTERN = /(?:\bqueensland\s+state\b|\bstate\s+mapping\b|\bstate[\s_-]*(?:controlled|designated)\b|\bstate\s+road\b|\btmr\b|\btransport\s+chief\s+executive\b|\bmandatory\b|\bvoluntary\b|\brail(?:way|\s+network)?\b)/i;
const LOCAL_TRANSPORT_NOISE_CORRIDOR_PATTERN = /(?:\blocal\s+mapping\b|\blocal\s+government\s+road\b|\bcouncil[\s_-]*designated\b|\bbrisbane\s+road\b)/i;

export const isTransportNoiseCorridorText = (...values) => {
  const text = values.flat(Infinity).filter(Boolean).join(' ');
  return TRANSPORT_NOISE_CORRIDOR_PATTERN.test(text);
};

const transportNoiseNodeText = node => [
  node?.title,
  node?.name,
  node?.id,
  node?.url,
  node?.portalItem?.title,
  node?.portalItem?.snippet,
  node?.portalItem?.description,
  node?.portalItem?.tags,
  node?.sourceJSON?.name,
  node?.layerDefinition?.name
];

export const isTransportNoiseCorridorNode = (node, path = '') =>
  !!node && isTransportNoiseCorridorText(path, transportNoiseNodeText(node));

const transportNoiseParentPath = node => {
  const parts = [];
  const seen = new Set();
  let current = node?.parent;
  while (current && !seen.has(current)) {
    seen.add(current);
    parts.unshift(current.title || current.name || current.id || '');
    current = current.parent;
  }
  return parts.filter(Boolean).join(' / ');
};

export const transportNoiseCorridorNodeScope = node => {
  const text = [...transportNoiseNodeText(node), transportNoiseParentPath(node)]
    .flat(Infinity)
    .filter(Boolean)
    .join(' ');
  if (STATE_TRANSPORT_NOISE_CORRIDOR_PATTERN.test(text)) return 'state';
  if (LOCAL_TRANSPORT_NOISE_CORRIDOR_PATTERN.test(text)) return 'local';
  return 'combined';
};

const transportNoiseRendererKeyText = (node, feature) => {
  const renderer = node?.renderer;
  const attrs = feature?.attributes || {};
  if (!renderer) return '';

  if (renderer.type === 'unique-value') {
    const fields = [renderer.field, renderer.field1, renderer.field2, renderer.field3]
      .filter(Boolean);
    const actual = fields.map(field => String(attrs[field] ?? ''));
    const delimiter = String(renderer.fieldDelimiter || ', ');
    const composite = actual.join(delimiter);
    const infos = [
      ...(renderer.uniqueValueInfos || []),
      ...((renderer.uniqueValueGroups || []).flatMap(group => group.uniqueValueInfos || []))
    ];
    const match = infos.find(info => {
      if (Array.isArray(info.values)) {
        return info.values.some(value => {
          const candidate = Array.isArray(value)
            ? value.map(part => String(part ?? '')).join(delimiter)
            : String(value ?? '');
          return candidate === composite || actual.includes(candidate);
        });
      }
      const candidate = String(info.value ?? '');
      return candidate === composite || actual.includes(candidate);
    });
    if (match) return [match.label, match.value, match.values].flat(Infinity).filter(Boolean).join(' ');
  }

  if (renderer.type === 'class-breaks' && renderer.field) {
    const value = Number(attrs[renderer.field]);
    const match = (renderer.classBreakInfos || []).find(info => {
      const min = info.minValue == null ? -Infinity : Number(info.minValue);
      const max = info.maxValue == null ? Infinity : Number(info.maxValue);
      return Number.isFinite(value) && value >= min && value <= max;
    });
    if (match) return String(match.label || '');
  }

  return String(renderer.label || renderer.defaultLabel || '');
};

export const transportNoiseCorridorFeatureKeyText = (node, feature) => {
  const attrs = feature?.attributes || {};
  const keyAttributes = Object.entries(attrs)
    .filter(([name, value]) => value != null && /(?:noise|category|class|type|source|designation|description|label|name|overlay|corridor|road|rail|state|local)/i.test(name))
    .map(([, value]) => String(value));
  return [transportNoiseRendererKeyText(node, feature), ...keyAttributes]
    .filter(Boolean)
    .join(' ')
    .trim();
};

/**
 * Reduce zoning legend candidates to the class covering the greatest area of
 * the selected lot. Features sharing the same key are totalled together so a
 * zone split into several polygons still competes by its combined coverage.
 */
export function selectDominantPolygonLegendFeatures(
  features,
  lotGeometry,
  geometryEngine,
  keyForFeature = null
) {
  const candidates = Array.isArray(features) ? features.filter(Boolean) : [];
  if (candidates.length <= 1 || !lotGeometry || !geometryEngine?.intersect) return candidates;

  const coverageByKey = new Map();
  let measured = false;
  candidates.forEach((feature, index) => {
    const geometry = feature?.geometry;
    if (!geometry || String(geometry.type || '').toLowerCase() !== 'polygon') return;
    try {
      const overlap = geometryEngine.intersect(geometry, lotGeometry);
      if (!overlap) return;
      let area = Number.NaN;
      if (typeof geometryEngine.geodesicArea === 'function') {
        try { area = Math.abs(Number(geometryEngine.geodesicArea(overlap, 'square-meters'))); } catch {}
      }
      if ((!Number.isFinite(area) || area <= 0) && typeof geometryEngine.planarArea === 'function') {
        try { area = Math.abs(Number(geometryEngine.planarArea(overlap, 'square-meters'))); } catch {}
      }
      if (!Number.isFinite(area) || area <= 0) return;
      measured = true;
      let rawKey = null;
      if (typeof keyForFeature === 'function') {
        try { rawKey = keyForFeature(feature); } catch {}
      }
      const key = String(rawKey || `__feature_${index}`);
      const entry = coverageByKey.get(key) || { area: 0, largestPiece: -1, feature };
      entry.area += area;
      if (area > entry.largestPiece) {
        entry.largestPiece = area;
        entry.feature = feature;
      }
      coverageByKey.set(key, entry);
    } catch {}
  });

  if (!measured || !coverageByKey.size) return candidates;
  let dominant = null;
  for (const entry of coverageByKey.values()) {
    if (!dominant || entry.area > dominant.area) dominant = entry;
  }
  return dominant?.feature ? [dominant.feature] : candidates;
}

/** Classify an intersecting TNC feature from its displayed key item first. */
export const transportNoiseCorridorFeatureScope = (node, feature) => {
  // The visible key item is authoritative. This prevents an incidental field
  // value on the feature or a broad parent-layer title from overriding it.
  const rendererKeyText = transportNoiseRendererKeyText(node, feature);
  if (STATE_TRANSPORT_NOISE_CORRIDOR_PATTERN.test(rendererKeyText)) return 'state';
  if (LOCAL_TRANSPORT_NOISE_CORRIDOR_PATTERN.test(rendererKeyText)) return 'local';
  const keyText = transportNoiseCorridorFeatureKeyText(node, feature);
  if (STATE_TRANSPORT_NOISE_CORRIDOR_PATTERN.test(keyText)) return 'state';
  if (LOCAL_TRANSPORT_NOISE_CORRIDOR_PATTERN.test(keyText)) return 'local';
  const nodeScope = transportNoiseCorridorNodeScope(node);
  if (nodeScope !== 'combined') return nodeScope;
  // A combined TNC layer's non-state key items are council/local mapping.
  return 'local';
};

/**
 * Return every renderable TNC leaf, including layers placed under hidden
 * "do not touch" groups. Loading the map first avoids the intermittent empty
 * result seen while portal-backed sublayers are still hydrating.
 */
export async function collectTransportNoiseCorridorDisplayNodes(root, { loadTimeoutMs = 8000 } = {}) {
  if (!root) return [];

  const loadTask = typeof root.loadAll === 'function'
    ? Promise.resolve().then(() => root.loadAll())
    : (typeof root.load === 'function' ? Promise.resolve().then(() => root.load()) : null);
  if (loadTask) {
    let timer = null;
    try {
      await Promise.race([
        loadTask.catch(() => null),
        new Promise(resolve => { timer = setTimeout(resolve, loadTimeoutMs); })
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  const results = [];
  const seen = new Set();
  const added = new Set();
  const visit = (node, inheritedMatch = false, parentPath = '') => {
    if (!node || seen.has(node)) return;
    seen.add(node);
    const label = String(node.title || node.name || node.id || '').trim();
    const path = [parentPath, label].filter(Boolean).join(' / ');
    const matches = inheritedMatch || isTransportNoiseCorridorNode(node, path);
    const children = mapLayerChildren(node);
    if (children.length) {
      children.forEach(child => visit(child, matches, path));
      return;
    }
    if (!matches || added.has(node) || !('visible' in node)) return;
    added.add(node);
    results.push(node);
  };
  visit(root);
  return results;
}

/**
 * Council services often publish local and state TNC classes in one combined
 * layer. Combined layers therefore belong in both report sections; explicitly
 * state- or local-designated leaves are kept in their matching section only.
 */
export async function collectLocalTransportNoiseCorridorDisplayNodes(root, options = {}) {
  const nodes = await collectTransportNoiseCorridorDisplayNodes(root, options);
  return nodes.filter(node => transportNoiseCorridorNodeScope(node) !== 'state');
}

export async function collectStateTransportNoiseCorridorDisplayNodes(root, options = {}) {
  const nodes = await collectTransportNoiseCorridorDisplayNodes(root, options);
  return nodes.filter(node => transportNoiseCorridorNodeScope(node) !== 'local');
}

const transportNoiseReportScope = title => {
  const text = String(title || '');
  if (/\blocal\s+mapping\b/i.test(text)) return 'local';
  if (/\b(?:queensland\s+)?state\s+mapping\b/i.test(text)) return 'state';
  return 'all';
};

const reportNodeArray = value => {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  try {
    if (typeof value.toArray === 'function') return value.toArray().filter(Boolean);
    if (typeof value[Symbol.iterator] === 'function') return [...value].filter(Boolean);
  } catch {}
  return [];
};

/**
 * Apply the report-section behaviour that every council should share. TNC is
 * special because council portal items use inconsistent names and often keep
 * the useful leaf layers inside hidden groups. Loading and merging those leaves
 * here also ensures their renderers exist before the report key is generated.
 */
export async function prepareMandatoryOverlayReportSection(root, title, collectorFn, { geometry = null } = {}) {
  const collected = typeof collectorFn === 'function' ? await collectorFn() : [];
  let nodes = reportNodeArray(collected);
  const transportNoise = isTransportNoiseCorridorText(title);
  const utilities = /^\s*utilities\s*$/i.test(String(title || ''));
  let tncObjectIdsByNode = null;
  let tncMatchCount = null;

  if (transportNoise) {
    const scope = transportNoiseReportScope(title);
    // Always inspect every TNC leaf. A single council layer can contain both
    // State and Local key classes, so the intersecting key—not the layer title—
    // determines which report section receives each feature.
    const sharedNodes = await collectTransportNoiseCorridorDisplayNodes(root);
    nodes = [...new Set([...nodes, ...sharedNodes])];
    await Promise.all(nodes.map(async node => {
      if (typeof node?.load !== 'function') return;
      let timer = null;
      try {
        await Promise.race([
          Promise.resolve(node.load()).catch(() => null),
          new Promise(resolve => { timer = setTimeout(resolve, 8000); })
        ]);
      } catch {
      } finally {
        if (timer) clearTimeout(timer);
      }
    }));

    if ((scope === 'local' || scope === 'state') && geometry) {
      tncObjectIdsByNode = new Map();
      tncMatchCount = 0;
      const scopedNodes = [];
      for (const node of nodes) {
        const hits = await queryStrictOverlayFeatureHits(node, geometry);
        const oidField = node?.objectIdField
          || (node?.fields || []).find(field => String(field?.type || '').toLowerCase() === 'oid')?.name;
        if (!oidField) continue;
        const ids = [];
        for (const feature of hits.features || []) {
          if (transportNoiseCorridorFeatureScope(node, feature) !== scope) continue;
          const id = Number(feature?.attributes?.[oidField]);
          if (Number.isFinite(id)) ids.push(id);
        }
        const uniqueIds = [...new Set(ids)];
        if (!uniqueIds.length) continue;
        tncObjectIdsByNode.set(node, uniqueIds);
        tncMatchCount += uniqueIds.length;
        scopedNodes.push(node);
      }
      nodes = scopedNodes;
    }
  }

  return {
    nodes,
    captureOptions: {
      forceAllVisible: true,
      // TNC keys must come only from features that intersect the selected lot.
      // Keep hidden source leaves queryable without falling back to every
      // class exposed by their renderer.
      legendAllRendererItems: utilities,
      legendUseExtent: utilities,
      legendIncludeHiddenNodes: transportNoise,
      legendStrictLotIntersection: transportNoise,
      tncObjectIdsByNode,
      tncMatchCount
    }
  };
}

/** Temporarily restrict combined TNC layers to the key items for one scope. */
export const applyTransportNoiseCorridorFeatureFilter = (nodes, objectIdsByNode) => {
  if (!(objectIdsByNode instanceof Map)) return () => {};
  const snapshots = [];
  for (const node of reportNodeArray(nodes)) {
    if (!objectIdsByNode.has(node)) continue;
    const oidField = node?.objectIdField
      || (node?.fields || []).find(field => String(field?.type || '').toLowerCase() === 'oid')?.name;
    if (!oidField || !('definitionExpression' in node)) continue;
    const ids = objectIdsByNode.get(node) || [];
    const previous = node.definitionExpression || '';
    const scoped = ids.length ? `${oidField} IN (${ids.join(',')})` : '1=0';
    try {
      snapshots.push([node, node.definitionExpression]);
      node.definitionExpression = previous ? `(${previous}) AND (${scoped})` : scoped;
    } catch {}
  }
  let restored = false;
  return () => {
    if (restored) return;
    restored = true;
    for (const [node, previous] of snapshots) {
      try { node.definitionExpression = previous; } catch {}
    }
  };
};

/**
 * Resolve the exact features touching a selected lot without changing the
 * layer's definition expression. The ID-first query is more reliable across
 * the mix of FeatureLayer and MapImageLayer sublayers used by councils, while
 * leaving every feature available for the report screenshot to render.
 */
export async function queryStrictOverlayFeatureHits(node, geometry, { timeoutMs = 8000 } = {}) {
  if (!node || !geometry) return { ids: [], features: [] };

  const within = promise => {
    let timer = null;
    return Promise.race([
      Promise.resolve(promise),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('overlay feature query timed out')), timeoutMs);
      })
    ]).finally(() => {
      if (timer) clearTimeout(timer);
    });
  };

  const query = { geometry, spatialRelationship: 'intersects' };
  let ids = [];
  try {
    if (typeof node.queryObjectIds === 'function') {
      const result = await within(node.queryObjectIds(query));
      ids = [...new Set((result || []).map(Number).filter(Number.isFinite))];
    }
  } catch {}

  const oid = node.objectIdField
    || (node.fields || []).find(field => String(field?.type || '').toLowerCase() === 'oid')?.name;
  if (!oid || typeof node.queryFeatures !== 'function') return { ids, features: [] };

  if (!ids.length) {
    try {
      const result = await within(node.queryFeatures({
        ...query,
        returnGeometry: true,
        outFields: ['*']
      }));
      const features = result?.features || [];
      ids = [...new Set(features.map(feature => Number(feature.attributes?.[oid])).filter(Number.isFinite))];
      return { ids, features };
    } catch {
      return { ids: [], features: [] };
    }
  }

  try {
    const result = await within(node.queryFeatures({
      where: `${oid} IN (${ids.join(',')})`,
      returnGeometry: true,
      outFields: ['*']
    }));
    return { ids, features: result?.features || [] };
  } catch {
    return { ids, features: [] };
  }
}

const usablePropertyInfoValue = value => {
  const text = String(value ?? '').trim();
  return text && text !== '--' ? text : '';
};

const DEFAULT_UTILITY_LAYER_PATTERN = /\b(?:utilit(?:y|ies)|power|electric|telecom|gas|water|sewer|storm[-\s]?water|reticulation)\b/i;

const utilityNodePath = node => {
  const parts = [];
  for (let current = node; current; current = current.parent) {
    parts.unshift(current.title || current.id || '');
  }
  return parts.filter(Boolean).join(' / ');
};

const defaultUtilityMapNode = node => {
  if (!node) return false;
  const tags = node.portalItem?.tags || node.tags || [];
  const text = [
    node.title,
    node.id,
    Array.isArray(tags) ? tags.join(' ') : tags,
    utilityNodePath(node)
  ].filter(Boolean).join(' ');
  return DEFAULT_UTILITY_LAYER_PATTERN.test(text);
};

const utilityPopupTemplate = (graphic, node) => {
  const attributes = graphic?.attributes || {};
  const fields = Array.isArray(node?.fields) ? node.fields : [];
  const fieldsByName = new Map(fields.map(field => [field.name, field]));
  const fieldInfos = Object.keys(attributes)
    .filter(name => {
      const type = String(fieldsByName.get(name)?.type || '').toLowerCase();
      return !['geometry', 'blob', 'raster'].includes(type);
    })
    .map(name => ({
      fieldName: name,
      label: fieldsByName.get(name)?.alias || name,
      visible: true
    }));
  return {
    title: node?.title || 'Utility details',
    content: fieldInfos.length
      ? [{ type: 'fields', fieldInfos }]
      : 'No utility attributes are available for this feature.'
  };
};

/**
 * Open the clicked utility feature before a council's parcel click handler runs.
 * Councils supply their own utility nodes; the shared fallback recognises common
 * utility layer names for older maps that do not expose a utility-node getter.
 */
export async function showUtilityInfoPopup(view, event, {
  enabled = true,
  utilityNodes = [],
  isUtilityNode = null
} = {}) {
  if (!enabled || !view || !event) return false;
  try { event.stopPropagation?.(); } catch {}

  let hitResponse;
  try {
    hitResponse = await view.hitTest(event);
  } catch {
    return false;
  }

  let suppliedNodes = utilityNodes;
  try {
    if (typeof suppliedNodes === 'function') suppliedNodes = suppliedNodes();
  } catch {
    suppliedNodes = [];
  }
  suppliedNodes = Array.from(suppliedNodes || []).filter(Boolean);
  const suppliedSet = new Set(suppliedNodes);
  const suppliedIds = new Set(suppliedNodes.map(node => node.id).filter(Boolean));

  const suppliedNodeMatches = node => {
    for (let current = node; current; current = current.parent) {
      if (suppliedSet.has(current) || (current.id && suppliedIds.has(current.id))) return true;
    }
    return false;
  };
  const nodeMatches = node => {
    if (!node) return false;
    try {
      if (typeof isUtilityNode === 'function' && isUtilityNode(node)) return true;
    } catch {}
    return suppliedNodes.length ? suppliedNodeMatches(node) : defaultUtilityMapNode(node);
  };

  const hits = (hitResponse?.results || [])
    .map(result => {
      const graphic = result?.graphic;
      const candidates = [graphic?.sourceLayer, graphic?.layer, result?.layer].filter(Boolean);
      return { graphic, node: candidates.find(nodeMatches) || null };
    })
    .filter(({ graphic, node }) => graphic && node);
  if (!hits.length) return false;

  const features = [];
  const seen = new Set();
  hits.forEach(({ graphic, node }) => {
    const oidField = node.objectIdField
      || (node.fields || []).find(field => String(field?.type || '').toLowerCase() === 'oid')?.name;
    const oid = oidField ? graphic.attributes?.[oidField] : null;
    const key = `${node.id || node.title || 'utility'}:${oid ?? features.length}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (!graphic.popupTemplate) {
      graphic.popupTemplate = node.popupTemplate || utilityPopupTemplate(graphic, node);
    }
    features.push(graphic);
  });
  if (!features.length) return false;

  try {
    const options = { location: event.mapPoint, features };
    if (typeof view.openPopup === 'function') {
      await Promise.resolve(view.openPopup(options));
    } else if (view.popup && typeof view.popup.open === 'function') {
      view.popup.open(options);
    } else {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** Show the same selected-property information bubble on every council map. */
export function showPropertyInfoPopup(view, info = {}, { location = null } = {}) {
  if (!view || !info?.feature?.geometry) return false;
  const reportOverlay = document.getElementById('rptOverlay');
  const reportViewer = document.getElementById('reportViewer');
  const overlayVisible = reportOverlay && (
    (reportOverlay.style.display && reportOverlay.style.display !== 'none')
    || reportOverlay.getAttribute('aria-hidden') === 'false'
  );
  const viewerVisible = reportViewer && (
    reportViewer.classList?.contains('active')
    || reportViewer.getAttribute('aria-hidden') === 'false'
  );
  if (overlayVisible || viewerVisible) return false;

  const address = usablePropertyInfoValue(info.addressText);
  const lot = usablePropertyInfoValue(info.lotText);
  const rows = [
    ['Address', address],
    ['Lot / plan', lot],
    ['Area', usablePropertyInfoValue(info.areaText)],
    ['Property class', usablePropertyInfoValue(info.classText)],
    ['Council', usablePropertyInfoValue(info.councilText)]
  ].filter(([, value]) => value);
  if (!rows.length) return false;

  const geometry = info.feature.geometry;
  const popupLocation = location
    || geometry.centroid
    || geometry.extent?.center
    || (geometry.type === 'point' ? geometry : null);
  if (!popupLocation) return false;

  const content = `<div class="lotwise-property-popup">${rows.map(([label, value]) =>
    `<div style="margin:0 0 6px"><strong>${htmlEsc(label)}:</strong> ${htmlEsc(value)}</div>`
  ).join('')}</div>`;
  const title = address || (lot ? `Lot ${lot}` : 'Property information');

  try {
    // The app owns parcel clicks, so disable the competing automatic layer
    // popup and explicitly open the selected-property summary instead.
    view.popupEnabled = false;
    if (typeof view.openPopup === 'function') {
      Promise.resolve(view.openPopup({ location: popupLocation, title, content })).catch(() => {});
    } else if (view.popup && typeof view.popup.open === 'function') {
      view.popup.open({ location: popupLocation, title, content });
    } else {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const NATIVE_PARCEL_REFERENCE_PATTERN = /(?:property[\s_-]*boundar|parcel[\s_-]*boundar|boundaries[\s_-]*(?:parcel|holding)|land[\s_-]*parcel[\s_-]*property[\s_-]*framework|property_boundaries_(?:parcel|holding)|\bdcdb\b|\bcadastr(?:e|al)?\b|\blot[\s_-]*(?:numbers?|labels?|plans?)\b)/i;

const nativeParcelReferenceText = node => {
  const tags = node?.portalItem?.tags || node?.tags || [];
  return [
    node?.title,
    node?.id,
    node?.url,
    node?.portalItem?.url,
    Array.isArray(tags) ? tags.join(' ') : tags
  ].filter(Boolean).join(' ');
};

export const isNativeParcelReferenceLayer = node =>
  !!node && NATIVE_PARCEL_REFERENCE_PATTERN.test(nativeParcelReferenceText(node));

const mapLayerChildren = node => {
  const children = [];
  for (const key of ['layers', 'sublayers']) {
    const collection = node?.[key];
    if (!collection) continue;
    try {
      if (typeof collection.toArray === 'function') children.push(...collection.toArray());
      else if (Array.isArray(collection)) children.push(...collection);
      else if (typeof collection.forEach === 'function') collection.forEach(child => children.push(child));
    } catch {}
  }
  return children;
};

const isInternalLegendLayer = node => {
  const title = String(node?.title || '').trim().replace(/\s+/g, ' ');
  return /\bdo[\s_-]*not[\s_-]*touch\b/i.test(title) ||
    /^(?:(?:qspatial )?land parcel property framework|addresses|land parcels|cadastral natural boundaries)$/i.test(title) ||
    /\/(?:QSCF_)?LandParcelPropertyFramework\/(?:MapServer|FeatureServer)(?:[/?#]|$)/i.test(node?.url || '');
};

export function createCouncilMapLegend(view, Legend) {
  const hideInternalEntries = (node, parentExcluded = false) => {
    if (!node) return;
    const excluded = parentExcluded || isInternalLegendLayer(node);
    if (excluded && 'legendEnabled' in node && node.legendEnabled !== false) {
      node.legendEnabled = false;
    }
    mapLayerChildren(node).forEach(child => hideInternalEntries(child, excluded));
  };
  const refresh = () => hideInternalEntries(view.map);
  refresh();
  const legend = new Legend({ view, respectLayerVisibility: true });
  // Portal-backed layers can populate their children as their layer views load.
  legend.addHandles(view.on('layerview-create', refresh));
  return legend;
}

export function createCouncilBasemapGallery(view, BasemapGallery, Basemap) {
  return new BasemapGallery({
    view,
    source: [
      // Light Gray Canvas and Imagery Hybrid, from Esri's public basemap items.
      new Basemap({ portalItem: { id: '979c6cc89af9449cbeb5342a439c6a76' } }),
      new Basemap({ portalItem: { id: '86265e5a4bbb4187a59719cf134e0018' } })
    ]
  });
}

const enableNativeParcelNode = node => {
  if (!node) return;
  if ('visible' in node) {
    try { node.visible = true; } catch {}
  }
  if ('labelsVisible' in node) {
    try { node.labelsVisible = true; } catch {}
  }
  try {
    node.minScale = 0;
    node.maxScale = 0;
  } catch {}
  if (node.type === 'sublayer') {
    try { node.updateFromJSON({ visible: true, minScale: 0, maxScale: 0 }); } catch {}
  }
  let parent = node.parent;
  while (parent) {
    if ('visible' in parent) {
      try { parent.visible = true; } catch {}
    }
    try {
      parent.minScale = 0;
      parent.maxScale = 0;
    } catch {}
    parent = parent.parent;
  }
};

export const showNativeParcelReferences = root => {
  const active = [];
  const seen = new Set();
  const visit = (node, insideParcelGroup = false) => {
    if (!node || seen.has(node)) return;
    seen.add(node);
    const isParcelReference = insideParcelGroup || isNativeParcelReferenceLayer(node);
    if (isParcelReference) {
      enableNativeParcelNode(node);
      active.push(node);
    }
    mapLayerChildren(node).forEach(child => visit(child, isParcelReference));
  };
  visit(root);
  return active;
};

export const prepareNativeParcelReferences = async (view, waitForIdle) => {
  const active = showNativeParcelReferences(view?.map);
  if (view?.whenLayerView) {
    const owners = new Set();
    active.forEach(node => {
      let owner = node;
      while (owner?.type === 'sublayer') owner = owner.parent;
      if (owner && owner !== view.map) owners.add(owner);
    });
    await Promise.all(Array.from(owners, owner =>
      Promise.resolve(view.whenLayerView(owner)).catch(() => null)
    ));
  }
  if (typeof waitForIdle === 'function') {
    try { await waitForIdle(120); } catch {}
  } else {
    await raf();
    await sleep(100);
  }
  return active;
};

export const attrEsc = value =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;');

const POD_PDF_WORKER_SRC =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
let podPdfLibPromise = null;

const ensurePodPdfjs = async () => {
  if (window.pdfjsLib) return window.pdfjsLib;
  if (!podPdfLibPromise) {
    podPdfLibPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      script.crossOrigin = 'anonymous';
      script.referrerPolicy = 'no-referrer';
      script.onload = () => {
        if (window.pdfjsLib) {
          try {
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = POD_PDF_WORKER_SRC;
          } catch (err) {
            console.warn('pdfjs worker init failed', err);
          }
          resolve(window.pdfjsLib);
        } else {
          reject(new Error('pdf.js did not load'));
        }
      };
      script.onerror = () => reject(new Error('Failed to load pdf.js'));
      document.head.appendChild(script);
    });
  }
  return podPdfLibPromise;
};

const podExtractPdfText = async file => {
  if (!file) throw new Error('No file selected');
  await ensurePodPdfjs();
  if (!window.pdfjsLib) throw new Error('PDF parser not available');
  const buffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
  let text = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items.map(item => item.str || '').filter(Boolean);
    text += strings.join(' ') + '\n';
  }
  return text;
};

const podParseSubdivisionsFromText = text => {
  if (!text) return [];
  const lines = text.split(/\r?\n/).map(t => t.trim()).filter(Boolean);
  const subdivisions = [];
  const planRegex = /\b((?:SP|RP|CP|BUP|SL|DP|SPRP)\s*-?\s*\d+)\b/i;
  const planLooseRegex = /((?:SP|RP|CP|BUP|SL|DP|SPRP)\s*-?\s*\d+)/i;
  const lotRegex = /\b(?:lot|lot\s*no\.?)\s*[:#-]?\s*([0-9A-Za-z-]+)\b/i;
  const comboRegex = /(\d+[A-Za-z-]?)(?:\s*(?:\/|on)\s*|\s*)((?:SP|RP|CP|BUP|SL|DP|SPRP)\s*-?\s*\d+)/i;
  const areaRegex = /(\d{1,3}(?:,\d{3})*(?:\.\d+)?)\s*(?:m2|m\u00b2|sqm|square metres?)/i;
  const addUnique = (lot, plan, areaSqm, raw) => {
    const key = `${lot || ''}_${plan || ''}`;
    if (!subdivisions.some(sub => `${sub.lot}_${sub.plan}` === key)) {
      subdivisions.push({ lot: lot || null, plan: plan || null, areaSqm: areaSqm ?? null, raw });
    }
  };

  [...text.matchAll(/\bLot\s+(\d+[A-Za-z-]?)\s+on\s+((?:SP|RP|CP|BUP|SL|DP|SPRP)\s*-?\s*\d+)\b/ig)]
    .forEach(match => addUnique(match[1].toUpperCase(), match[2].replace(/[\s-]+/g, '').toUpperCase(), null, match[0]));
  [...text.matchAll(/\b(\d+[A-Za-z-]?)\s*(?:\/|on)?\s*((?:SP|RP|CP|BUP|SL|DP|SPRP)\s*-?\s*\d+)\b/ig)]
    .forEach(match => addUnique(match[1].toUpperCase(), match[2].replace(/[\s-]+/g, '').toUpperCase(), null, match[0]));

  let current = null;
  const pushCurrent = () => {
    if (!current) return;
    if (!current.lot && !current.plan) return;
    if (typeof current.areaSqm !== 'number' || !Number.isFinite(current.areaSqm)) {
      current.areaSqm = null;
    }
    addUnique(current.lot, current.plan, current.areaSqm, current.raw);
  };

  for (const line of lines) {
    const normalized = line.replace(/\s+/g, ' ');
    const lotMatch = normalized.match(lotRegex);
    let planMatch = normalized.match(planRegex);
    if (!planMatch) planMatch = normalized.match(planLooseRegex);
    const comboMatch = normalized.match(comboRegex);
    const areaMatch = normalized.match(areaRegex);
    let candidateLot = null;
    let candidatePlan = null;

    if (comboMatch) {
      candidateLot = comboMatch[1].toUpperCase();
      candidatePlan = comboMatch[2].replace(/[\s-]+/g, '').toUpperCase();
    }
    if (lotMatch) candidateLot = lotMatch[1].toUpperCase();
    if (planMatch) {
      candidatePlan = planMatch[1].replace(/[\s-]+/g, '').toUpperCase();
      if (!candidateLot && typeof planMatch.index === 'number') {
        const prefix = normalized.slice(0, planMatch.index).trim();
        const inline = prefix.match(/(\d+[A-Za-z-]?)/);
        if (inline) candidateLot = inline[1].toUpperCase();
      }
    }

    const shouldStartNew = !current ||
      (candidateLot && current.lot && candidateLot !== current.lot) ||
      (candidatePlan && current.plan && candidatePlan !== current.plan);
    if (shouldStartNew) {
      pushCurrent();
      current = { lot: null, plan: null, areaSqm: null, raw: normalized };
    } else if (current) {
      current.raw = normalized;
    } else {
      current = { lot: null, plan: null, areaSqm: null, raw: normalized };
    }

    if (candidateLot) current.lot = candidateLot;
    if (candidatePlan) current.plan = candidatePlan;
    if (areaMatch) {
      const parsed = parseFloat(areaMatch[1].replace(/,/g, ''));
      if (!Number.isNaN(parsed)) current.areaSqm = parsed;
    }
  }

  pushCurrent();
  return subdivisions;
};

export function initPodUpload({ focusOnLotPlan, uploadMessage = ' Upload to ArcGIS coming soon.' } = {}) {
  const form = $('podForm');
  const input = $('podFile');
  const statusEl = $('podStatus');
  const list = $('podResultList');
  const wrap = $('podResultWrap');
  const submitBtn = $('podSubmitBtn');
  if (!form || !input || !statusEl) return false;

  const setStatus = (msg, isError = false) => {
    statusEl.textContent = msg;
    statusEl.classList.toggle('error', !!isError);
  };
  const setBusy = busy => {
    if (submitBtn) {
      submitBtn.disabled = busy;
      submitBtn.textContent = busy ? 'Uploading...' : 'Upload & Import';
    }
    input.disabled = busy;
  };
  const renderResults = (items = []) => {
    if (!wrap || !list) return;
    if (!items.length) {
      wrap.hidden = true;
      list.innerHTML = '';
      return;
    }
    wrap.hidden = false;
    list.innerHTML = items.map(sub => {
      const lotRaw = sub.lot || '';
      const planRaw = sub.plan || '';
      const lot = htmlEsc(lotRaw || '?');
      const plan = htmlEsc(planRaw || 'Unknown plan');
      const area = sub.areaSqm ? `${sub.areaSqm.toLocaleString()} sqm` : 'Area N/A';
      const btn = sub.lot && sub.plan
        ? `<button class="pod-zoom-btn" data-lot="${attrEsc(lotRaw)}" data-plan="${attrEsc(planRaw)}">Use</button>`
        : '';
      return `<li><div class="pod-result-row">${btn}<div>Lot ${lot} on ${plan} (${area})</div></div></li>`;
    }).join('');
  };
  const focusLotPlan = async (lot, plan) =>
    typeof focusOnLotPlan === 'function' ? !!(await focusOnLotPlan(lot, plan)) : false;

  list?.addEventListener('click', async evt => {
    const btn = evt.target.closest('.pod-zoom-btn');
    if (!btn) return;
    evt.preventDefault();
    let { lot, plan } = btn.dataset;
    if (!lot || !plan) {
      const txt = (btn.closest('.pod-result-row')?.innerText || '').trim();
      const match = txt.match(/Lot\s+(\S+)\s+on\s+(\S+)/i);
      if (match) {
        lot = match[1];
        plan = match[2];
      }
    }
    if (!lot || !plan) {
      setStatus('Missing lot/plan on selection.', true);
      return;
    }
    setBusy(true);
    setStatus(`Zooming to Lot ${lot} on ${plan}...`);
    const ok = await focusLotPlan(lot, plan);
    setBusy(false);
    setStatus(ok ? `Focused on Lot ${lot} on ${plan}.` : `Could not locate Lot ${lot} on ${plan} in the available parcel datasets.`, !ok);
  });

  input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    const nameEl = $('podFileName');
    if (file) {
      if (nameEl) nameEl.textContent = file.name;
      setStatus(`Ready to import ${file.name}`);
    } else {
      if (nameEl) nameEl.textContent = 'No file chosen';
      setStatus('Select a POD PDF to begin.');
      renderResults([]);
    }
  });

  form.addEventListener('submit', async evt => {
    evt.preventDefault();
    if (!input.files || !input.files.length) {
      setStatus('Choose a POD PDF first.', true);
      return;
    }
    const file = input.files[0];
    setBusy(true);
    setStatus('Parsing PDF locally...');
    renderResults([]);
    try {
      const text = await podExtractPdfText(file);
      if (!text || !text.trim()) throw new Error('PDF did not contain readable text.');
      const subdivisions = podParseSubdivisionsFromText(text);
      renderResults(subdivisions);
      const count = subdivisions.length;
      let msg = count ? `Parsed ${count} subdivision${count === 1 ? '' : 's'} locally.` : 'No subdivisions detected.';
      let statusError = false;
      const focusTarget = subdivisions.find(sub => sub.lot && sub.plan);
      if (count === 1 && focusTarget) {
        const zoomed = await focusLotPlan(focusTarget.lot, focusTarget.plan);
        if (zoomed) {
          msg += ` Zoomed to Lot ${focusTarget.lot} on ${focusTarget.plan}.`;
        } else {
          msg += ` Could not locate Lot ${focusTarget.lot} on ${focusTarget.plan} in the available parcel datasets.`;
          statusError = true;
        }
      } else if (count > 1) {
        msg += ' Choose a lot below to zoom.';
      }
      if (uploadMessage) msg += uploadMessage;
      setStatus(msg, statusError);
    } catch (err) {
      console.error(err);
      setStatus(err.message || 'Local parsing failed', true);
    } finally {
      setBusy(false);
    }
  });

  const dropZone = $('podDropZone');
  const setFile = file => {
    if (!file) return;
    try {
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
    } catch {
      setStatus('Choose the PDF with the file picker.', true);
      return;
    }
    const nameEl = $('podFileName');
    if (nameEl) nameEl.textContent = file.name;
    setStatus(`Ready to import ${file.name}`);
  };
  const prevent = evt => {
    evt.preventDefault();
    evt.stopPropagation();
  };
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropZone?.addEventListener(eventName, prevent);
  });
  dropZone?.addEventListener('dragenter', () => dropZone.classList.add('dragover'));
  dropZone?.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone?.addEventListener('dragend', () => dropZone.classList.remove('dragover'));
  dropZone?.addEventListener('drop', evt => {
    dropZone.classList.remove('dragover');
    const file = evt.dataTransfer?.files?.[0];
    if (file && file.type === 'application/pdf') {
      setFile(file);
    } else {
      setStatus('Drop a PDF file.', true);
    }
  });

  return true;
}

export function addCorsHosts(esriConfig, hosts) {
  try {
    const list = esriConfig.request.corsEnabledServers;
    hosts.forEach(host => {
      if (!list.includes(host)) list.push(host);
    });
  } catch {}
}

export const getQueryParam = name => {
  try {
    return new URLSearchParams(window.location.search).get(name);
  } catch {
    return null;
  }
};

export const parseLotPlanReference = value => {
  const text=String(value||"").trim();
  if(!text || text==="--") return null;
  const slashMatch=text.match(/^\s*(?:lot\s+)?([^/]+?)\s*\/\s*([^/\s]+)\s*$/i);
  if(slashMatch) return {lot:slashMatch[1].trim(),plan:slashMatch[2].trim()};
  const onMatch=text.match(/^\s*lot\s+(.+?)\s+on\s+([^\s]+)\s*$/i);
  if(onMatch) return {lot:onMatch[1].trim(),plan:onMatch[2].trim()};
  const compact=text.replace(/[^A-Za-z0-9]/g,"").match(/^(\d+)([A-Za-z]{1,6}\d+[A-Za-z0-9]*)$/);
  return compact ? {lot:compact[1],plan:compact[2]} : null;
};

export function buildInteractivePropertyMapUrl({pageUrl,lotPlan,lot,plan}={}){
  const parsed=lot&&plan ? {lot:String(lot).trim(),plan:String(plan).trim()} : parseLotPlanReference(lotPlan);
  if(!parsed?.lot || !parsed?.plan || !pageUrl) return null;
  try{
    const url=new URL(String(pageUrl));
    if(!/^(?:https?:|file:)$/.test(url.protocol)) return null;
    url.pathname=url.pathname.replace(/\/__va-report-ui\//i,"/");
    url.search="";
    url.hash="";
    url.searchParams.set("interactiveMap","1");
    url.searchParams.set("mapOnly","1");
    url.searchParams.set("lot",parsed.lot);
    url.searchParams.set("plan",parsed.plan);
    return url.href;
  }catch{
    return null;
  }
}

const interactiveMapLayerItems = collection => {
  if(!collection) return [];
  if(typeof collection.toArray==="function") return collection.toArray();
  try{ return Array.from(collection); }catch{ return []; }
};

const interactiveMapLayerChildren = layer => {
  const layers=interactiveMapLayerItems(layer?.layers);
  const sublayers=interactiveMapLayerItems(layer?.sublayers);
  return layers.length ? layers : sublayers;
};

const normaliseInteractiveLayerTitle = value => String(value||"")
  .toLowerCase()
  .replace(/&/g," and ")
  .replace(/[^a-z0-9]+/g," ")
  .trim();

const interactiveOverlayPattern = title => {
  const value=normaliseInteractiveLayerTitle(title);
  if(!value || value==="property") return null;
  if(/zoning|zone/.test(value)) return /\b(?:zoning|zone|precinct)\b/i;
  if(/neighbou?rhood/.test(value)) return /neighbou?rhood|local plan/i;
  if(/utilit|water|sewer|stormwater/.test(value)) return /utilit|water|sewer|stormwater|drainage/i;
  if(/acid/.test(value)) return /acid/i;
  if(/transport/.test(value)) return /transport|road|rail|airport|corridor/i;
  if(/air quality/.test(value)) return /air quality/i;
  if(/noise|acoustic/.test(value)) return /noise|acoustic/i;
  if(/bushfire|fire danger|ffdi/.test(value)) return /bushfire|fire danger|ffdi/i;
  if(/flood/.test(value)) return /flood|overland flow|storm tide/i;
  if(/heritage/.test(value)) return /heritage/i;
  if(/biodiversity|ecology|environment|vegetation/.test(value)) return /biodiversity|ecolog|environment|vegetation|habitat/i;
  const words=value.split(/\s+/).filter(word=>word.length>2);
  return words.length ? new RegExp(words.map(word=>word.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join(".*"),"i") : null;
};

export function applyInteractiveReportOverlay(view,{overlayTitle,layerTitles,selectionLayer}={}){
  const map=view?.map;
  if(!map) return {matched:0};
  const requested=new Set((Array.isArray(layerTitles)?layerTitles:[])
    .map(normaliseInteractiveLayerTitle)
    .filter(Boolean));
  const fallbackPattern=requested.size ? null : interactiveOverlayPattern(overlayTitle);
  let matched=0;

  const selectNode=(node,ancestorSelected=false)=>{
    if(!node) return false;
    const title=normaliseInteractiveLayerTitle(node.title||node.id);
    const selfSelected=ancestorSelected || requested.has(title) || (!!fallbackPattern && fallbackPattern.test(title));
    const children=interactiveMapLayerChildren(node);
    let childSelected=false;
    for(const child of children){
      if(selectNode(child,selfSelected)) childSelected=true;
    }
    const keepSelection=node===selectionLayer;
    const selected=keepSelection || selfSelected || childSelected;
    if(selfSelected && !ancestorSelected) matched+=1;
    if("visible" in node){
      try{ node.visible=selected; }catch{}
    }
    if(selected && ("minScale" in node || "maxScale" in node)){
      try{ node.minScale=0; node.maxScale=0; }catch{}
    }
    return selected;
  };

  for(const layer of interactiveMapLayerItems(map.layers)) selectNode(layer,false);
  try{ if(selectionLayer) selectionLayer.visible=true; }catch{}
  try{ view.requestUpdate?.(); }catch{}
  return {matched};
}

export function prepareInteractiveMapOnlyDocument(windowRef=typeof window!=="undefined"?window:null){
  const documentRef=windowRef?.document;
  if(!documentRef?.documentElement) return false;
  documentRef.documentElement.classList.add("lot-wise-map-only-pending");
  if(!documentRef.getElementById("lotWiseMapOnlyStyles")){
    const style=documentRef.createElement("style");
    style.id="lotWiseMapOnlyStyles";
    style.textContent=`
      html.lot-wise-map-only-pending,
      html.lot-wise-map-only-pending body{
        width:100%!important;
        height:100%!important;
        margin:0!important;
        overflow:hidden!important;
        background:#e8eaed!important;
      }
      html.lot-wise-map-only-pending body>*{visibility:hidden!important}
      html.lot-wise-map-only-pending #viewDiv,
      html.lot-wise-map-only-pending #viewDiv *,
      html.lot-wise-map-only-pending #accessGate,
      html.lot-wise-map-only-pending #accessGate *{visibility:visible!important}
      html.lot-wise-map-only #viewDiv .esri-ui-top-left,
      html.lot-wise-map-only #viewDiv .esri-ui-top-right,
      html.lot-wise-map-only #viewDiv .esri-ui-bottom-left,
      html.lot-wise-map-only #viewDiv .esri-popup{display:none!important}
    `;
    (documentRef.head||documentRef.documentElement).appendChild(style);
  }
  return true;
}

export function isolateInteractiveMapDocument(windowRef=typeof window!=="undefined"?window:null){
  const documentRef=windowRef?.document;
  const viewDiv=documentRef?.getElementById("viewDiv");
  if(!documentRef || !viewDiv) return false;
  const accessGate=documentRef.getElementById("accessGate");
  const accessBlocked=accessGate && accessGate.classList.contains("active") && accessGate.getAttribute("aria-hidden")!=="true";
  if(accessBlocked && windowRef.__LOT_WISE_PAYWALL_ENABLED__!==false) return false;

  let current=viewDiv;
  while(current && current!==documentRef.body){
    const parent=current.parentElement;
    if(!parent) break;
    for(const sibling of parent.children){
      if(sibling!==current) sibling.style.setProperty("display","none","important");
    }
    current.style.setProperty("display","block","important");
    current.style.setProperty("position","fixed","important");
    current.style.setProperty("inset","0","important");
    current.style.setProperty("width","100%","important");
    current.style.setProperty("height","100%","important");
    current.style.setProperty("min-width","0","important");
    current.style.setProperty("min-height","0","important");
    current.style.setProperty("margin","0","important");
    current.style.setProperty("padding","0","important");
    current.style.setProperty("overflow","hidden","important");
    current=parent;
  }
  documentRef.documentElement.style.cssText="width:100%;height:100%;margin:0;overflow:hidden";
  documentRef.body.style.cssText="width:100%;height:100%;margin:0;padding:0;overflow:hidden;background:#e8eaed";
  documentRef.documentElement.classList.remove("lot-wise-map-only-pending");
  documentRef.documentElement.classList.add("lot-wise-map-only");
  windowRef.dispatchEvent(new Event("resize"));
  windowRef.setTimeout(()=>windowRef.dispatchEvent(new Event("resize")),250);
  return true;
}

export function focusInteractivePropertyMapFromQuery(windowRef=typeof window!=="undefined"?window:null){
  try{
    if(!windowRef?.location) return false;
    const params=new URLSearchParams(windowRef.location.search||"");
    if(params.get("interactiveMap")!=="1") return false;
    const lot=params.get("lot")?.trim();
    const plan=params.get("plan")?.trim();
    const mapOnly=params.get("mapOnly")==="1";
    const overlayTitle=params.get("overlay")?.trim()||"property";
    const layerTitles=params.getAll("layer").map(value=>value.trim()).filter(Boolean);
    if(!lot || !plan) return false;
    if(mapOnly) prepareInteractiveMapOnlyDocument(windowRef);
    const schedule=typeof windowRef.setTimeout==="function"
      ? windowRef.setTimeout.bind(windowRef)
      : setTimeout;
    const startedAt=Date.now();
    let invoked=false;
    const tryFocus=()=>{
      const automation=windowRef.__LOT_WISE_REPORT_AUTOMATION__;
      const focus=automation?.focusOnLotPlan;
      if(typeof focus!=="function"){
        if(Date.now()-startedAt<300000) schedule(tryFocus,200);
        return;
      }
      if(invoked) return;
      invoked=true;
      Promise.resolve(focus(lot,plan)).then(focused=>{
        if(!focused) return;
        const view=automation.getView?.();
        applyInteractiveReportOverlay(view,{
          overlayTitle,
          layerTitles,
          selectionLayer:automation.getSelectionLayer?.()
        });
        if(mapOnly) isolateInteractiveMapDocument(windowRef);
      }).catch(error=>{
        try{ console.warn("Could not focus the interactive report map:",error); }catch{}
      });
    };
    tryFocus();
    return true;
  }catch{
    return false;
  }
}

if(typeof window!=="undefined") focusInteractivePropertyMapFromQuery(window);

export const formatRemaining = ms => {
  if (ms < 0) ms = 0;
  const total = Math.floor(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${minutes}:${String(seconds).padStart(2, '0')}`;
};

export const setPaymentLink = url => {
  const link = $('accessPayLink');
  if (link) link.href = url;
};

export const setTimerVisible = show => {
  const timer = $('accessGateTimer');
  if (timer) timer.hidden = !show;
};

export const loadPaymentUrl = async () => {
  if (window.__LOT_WISE_FILE_MODE__) return null;
  try {
    const res = await fetch('/api/payment-config', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      if (json && json.paymentUrl) return json.paymentUrl;
    }
  } catch {}
  return null;
};

export const checkToken = async key => {
  if (window.__LOT_WISE_FILE_MODE__) {
    return {
      ok: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    };
  }
  try {
    const query = key ? `?key=${encodeURIComponent(key)}` : '';
    const res = await fetch(`/api/access-status${query}`, {
      cache: 'no-store'
    });
    if (res.ok) {
      const json = await res.json();
      return {
        ok: true,
        accessType: json.accessType || 'paid',
        expiresAt: json.expiresAt || null
      };
    }
    const text = await res.text();
    let message = 'Access denied.';
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.error) message = parsed.error;
    } catch {}
    return { ok: false, error: message };
  } catch {
    return { ok: false, error: 'Access check failed.' };
  }
};

export const setReportViewerVisible = on => {
  const viewer = $('reportViewer');
  if (!viewer) return;
  viewer.classList.toggle('active', !!on);
  viewer.setAttribute('aria-hidden', on ? 'false' : 'true');
};

export const setReportFrameHTML = html => {
  const frame = $('reportFrame');
  if (frame) frame.srcdoc = html || '';
};

export const QSCF_LAND_PARCEL_LAYER_URL =
  "https://spatial-gis.information.qld.gov.au/arcgis/rest/services/PlanningCadastre/QSCF_LandParcelPropertyFramework/MapServer/120";

const QSCF_PARCEL_FIELDS = [
  "lot", "plan", "lotplan", "tenure", "tenure_code", "statedarea", "statedareaunit",
  "excl_area", "lot_volume", "feat_name", "alias_name", "cms_no", "acc_code_desc",
  "acc_method", "acc_value", "surv_ind", "is_base", "is_multi", "is_volumetric",
  "parcel_state", "locality", "lga", "totalstrata", "horzstrata", "vertstrata",
  "uniqueid", "last_edited_date"
];

const qscfCompactLotPlan = value => {
  let text=String(value||"").toUpperCase().trim();
  if(!text || text==="--") return "";
  text=text.replace(/^LOT\s+/i,"").replace(/\s+ON\s+/i,"/");
  const split=text.match(/^([A-Z0-9.-]+)\s*\/\s*([A-Z]{1,6}\s*\d+[A-Z0-9.-]*)$/i);
  if(split) return `${split[1]}${split[2]}`.replace(/[^A-Z0-9]/g,"");
  return text.replace(/[^A-Z0-9]/g,"");
};

const qscfSqlText = value => String(value||"").replace(/'/g,"''");

const qscfGeometryJson = geometry => {
  if(!geometry) return null;
  try{
    const json=typeof geometry.toJSON==="function" ? geometry.toJSON() : JSON.parse(JSON.stringify(geometry));
    if(!json) return null;
    const sr=json.spatialReference || geometry.spatialReference;
    if(sr && !json.spatialReference){
      json.spatialReference=typeof sr.toJSON==="function" ? sr.toJSON() : sr;
    }
    return json;
  }catch{
    return null;
  }
};

const qscfGeometryType = geometry => {
  if(geometry?.rings) return "esriGeometryPolygon";
  if(geometry?.paths) return "esriGeometryPolyline";
  if(geometry?.points) return "esriGeometryMultipoint";
  if(Number.isFinite(Number(geometry?.x)) && Number.isFinite(Number(geometry?.y))) return "esriGeometryPoint";
  if([geometry?.xmin,geometry?.ymin,geometry?.xmax,geometry?.ymax].every(value=>Number.isFinite(Number(value)))){
    return "esriGeometryEnvelope";
  }
  return "esriGeometryPolygon";
};

const qscfSpatialReferenceId = geometry => {
  const sr=geometry?.spatialReference;
  const wkid=Number(sr?.latestWkid || sr?.wkid);
  return Number.isFinite(wkid) && wkid>0 ? wkid : null;
};

const qscfQuery = async (layerUrl, parameters, signal) => {
  const body=new URLSearchParams();
  Object.entries({f:"json",...parameters}).forEach(([key,value])=>{
    if(value!==undefined && value!==null && value!=="") body.set(key,String(value));
  });
  const response=await fetch(`${layerUrl}/query`,{
    method:"POST",
    headers:{"Content-Type":"application/x-www-form-urlencoded;charset=UTF-8"},
    body:body.toString(),
    signal
  });
  if(!response.ok) throw new Error(`QSCF request failed (${response.status})`);
  const payload=await response.json();
  if(payload?.error) throw new Error(payload.error.message || "QSCF query failed");
  return payload;
};

const qscfFeatureAttributes = feature => ({...(feature?.attributes||{})});

export async function queryQueenslandCadastralData({lotPlan,geometry,timeoutMs=12000}={}){
  const compactLotPlan=qscfCompactLotPlan(lotPlan);
  const selectedGeometry=qscfGeometryJson(geometry);
  const controller=typeof AbortController!=="undefined" ? new AbortController() : null;
  const timer=controller ? setTimeout(()=>controller.abort(),Math.max(1000,Number(timeoutMs)||12000)) : null;
  const signal=controller?.signal;
  try{
    let parcelPayload=null;
    if(compactLotPlan){
      parcelPayload=await qscfQuery(QSCF_LAND_PARCEL_LAYER_URL,{
        where:`lotplan='${qscfSqlText(compactLotPlan)}'`,
        outFields:QSCF_PARCEL_FIELDS.join(","),
        returnGeometry:"false",
        resultRecordCount:"10"
      },signal);
    }
    if(!parcelPayload?.features?.length && selectedGeometry){
      const inSR=qscfSpatialReferenceId(selectedGeometry);
      const geometryParameters={
        where:"1=1",
        geometry:JSON.stringify(selectedGeometry),
        geometryType:qscfGeometryType(selectedGeometry),
        inSR:inSR || undefined,
        outFields:QSCF_PARCEL_FIELDS.join(","),
        returnGeometry:"false",
        resultRecordCount:"25"
      };
      parcelPayload=await qscfQuery(QSCF_LAND_PARCEL_LAYER_URL,{
        ...geometryParameters,
        spatialRel:"esriSpatialRelContains"
      },signal);
      if(!parcelPayload?.features?.length){
        parcelPayload=await qscfQuery(QSCF_LAND_PARCEL_LAYER_URL,{
          ...geometryParameters,
          spatialRel:"esriSpatialRelIntersects"
        },signal);
      }
    }

    const candidates=Array.isArray(parcelPayload?.features)?parcelPayload.features:[];
    const exactCandidates=compactLotPlan
      ? candidates.filter(feature=>qscfCompactLotPlan(feature?.attributes?.lotplan)===compactLotPlan)
      : [];
    const parcelFeatures=exactCandidates.length
      ? exactCandidates
      : [candidates.find(feature=>String(feature?.attributes?.is_base||"").toLowerCase()==="yes") || candidates[0]].filter(Boolean);
    const parcelFeature=parcelFeatures[0] || null;
    if(!parcelFeature){
      return {
        ok:false,
        reason:"parcel_not_found",
        lotPlan:compactLotPlan || null,
        parcel:null,
        source:{parcel:QSCF_LAND_PARCEL_LAYER_URL},
        queriedAt:new Date().toISOString()
      };
    }

    return {
      ok:true,
      lotPlan:compactLotPlan || parcelFeature?.attributes?.lotplan || null,
      parcel:qscfFeatureAttributes(parcelFeature),
      parcelPartCount:parcelFeatures.length,
      source:{parcel:QSCF_LAND_PARCEL_LAYER_URL},
      queriedAt:new Date().toISOString()
    };
  }finally{
    if(timer) clearTimeout(timer);
  }
}

const qscfFormatArea = attrs => {
  const amount=Number(attrs?.statedarea);
  if(!Number.isFinite(amount)) return "--";
  const unit=String(attrs?.statedareaunit||"Square Meter").trim();
  const unitText=/square\s*met/i.test(unit) ? "m²" : unit;
  return `${amount.toLocaleString("en-AU",{maximumFractionDigits:2})} ${unitText}`;
};

const STATE_REPORT_MAPPING_PATTERN = /(?:\bstate(?:wide)?\b|\bqueensland\b|\bqld\b|\bstate\s+planning\s+policy\b|\bspp\b|\bqdc\b|\btmr\b)/i;
const LOCAL_REPORT_MAPPING_PATTERN = /(?:\blocal\s+mapping\b|\blocal\s+planning\s+scheme\b|\bcouncil\s+mapping\b)/i;

export const propertyReportMappingScope = shot => {
  const explicitScope=String(shot?.mappingScope||shot?.mappingType||"").trim().toLowerCase();
  if(explicitScope==="state" || explicitScope==="local") return explicitScope;
  const searchableText=[shot?.title,shot?.note]
    .filter(Boolean)
    .join(" ")
    .replace(/<[^>]*>/g," ");
  if(LOCAL_REPORT_MAPPING_PATTERN.test(searchableText)) return "local";
  return STATE_REPORT_MAPPING_PATTERN.test(searchableText) ? "state" : "local";
};

const QDC_NARROW_FRONTAGE_TABLE = [
  {min:14.5,max:15.0,low:1.425,mid:1.9,label:"14.501 m to 15 m"},
  {min:14.0,max:14.5,low:1.35,mid:1.8,label:"14.001 m to 14.5 m"},
  {min:13.5,max:14.0,low:1.275,mid:1.7,label:"13.501 m to 14 m"},
  {min:13.0,max:13.5,low:1.2,mid:1.6,label:"13.001 m to 13.5 m"},
  {min:12.5,max:13.0,low:1.125,mid:1.5,label:"12.501 m to 13 m"},
  {min:12.0,max:12.5,low:1.05,mid:1.4,label:"12.001 m to 12.5 m"},
  {min:11.5,max:12.0,low:0.975,mid:1.3,label:"11.501 m to 12 m"},
  {min:11.0,max:11.5,low:0.9,mid:1.2,label:"11.001 m to 11.5 m"},
  {min:10.5,max:11.0,low:0.825,mid:1.1,label:"10.501 m to 11 m"},
  {min:-Infinity,max:10.5,low:0.75,mid:1.0,label:"10.5 m or less"}
];

export function qdcNarrowFrontageRow(frontage) {
  if (frontage == null || frontage > 15) return null;
  return QDC_NARROW_FRONTAGE_TABLE.find(row => frontage > row.min && frontage <= row.max)
    || QDC_NARROW_FRONTAGE_TABLE[QDC_NARROW_FRONTAGE_TABLE.length - 1];
}

const QDC_SITE_COVERAGE_SOURCE = {
  label: 'Queensland Development Code and transition rules',
  url: 'https://www.business.qld.gov.au/industries/building-property-development/building-construction/laws-codes-standards/queensland-development-code'
};
export const BCC_DWELLING_HOUSE_SOURCE = {
  label: 'Brisbane City Plan · Dwelling house code',
  url: 'https://cityplan.brisbane.qld.gov.au/eplan/rules/0/162/0/0/0/264'
};
export const BCC_SMALL_LOT_SOURCE = {
  label: 'Brisbane City Plan · Dwelling house (small lot) code',
  url: 'https://cityplan.brisbane.qld.gov.au/eplan/rules/0/163/0/15287/0'
};
export const BCC_SMALL_LOT_AMENDMENT_URL = 'https://www.brisbane.qld.gov.au/content/dam/brisbanecitycouncil/corpwebsite/building-and-planning/documents/schedule-of-amendments-citywide-amendment-more-homes-sooner-lm-density-residential-design-v37-2026.pdf';
const MBRC_SITE_COVERAGE_SOURCE = {
  label: 'Moreton Bay Planning Scheme',
  url: 'https://www.moretonbay.qld.gov.au/Services/Building-Development/Planning-Schemes/MBRC/MBRC-Planning-Scheme-Online'
};
const LOGAN_SITE_COVERAGE_SOURCE = {
  label: 'Logan Planning Scheme v9.2, dwelling house code',
  url: 'https://s3-ap-southeast-2.amazonaws.com/lcc-docs-planning/root/Logan%20Planning%20Scheme%202015/LPS%202015%20V9.2%20%28July%202025%29/Documents%20%28LPS%20V9.2%29/Part%209-3-2%20Dev%20code%20-%20Dual%20occ%20%26%20Dwelling%20house%20%28LPS%20v9_2%29.pdf'
};
const LOGAN_LOW_DENSITY_SITE_COVERAGE_SOURCE = {
  label: 'Logan Planning Scheme v9.2, Low density residential zone code',
  url: 'https://s3-ap-southeast-2.amazonaws.com/lcc-docs-planning/root/Logan%20Planning%20Scheme%202015/LPS%202015%20V9.2%20%28July%202025%29/Documents%20%28LPS%20V9.2%29/Part%206-2-5%20Zone%20code%20-%20Low%20density%20residential%20%28LPS%20v9_2%29.pdf'
};
const LOGAN_LOW_MEDIUM_SITE_COVERAGE_SOURCE = {
  label: 'Logan Planning Scheme v9.2, Low-medium density residential zone code',
  url: 'https://s3-ap-southeast-2.amazonaws.com/lcc-docs-planning/root/Logan%20Planning%20Scheme%202015/LPS%202015%20V9.2%20%28July%202025%29/Documents%20%28LPS%20V9.2%29/Part%206-2-7%20Zone%20code%20-%20Low-medium%20density%20residential%20%28LPS%20v9_2%29.pdf'
};
const GOLD_COAST_SITE_COVERAGE_SOURCE = {
  label: 'Gold Coast City Plan',
  url: 'https://cityplan.goldcoast.qld.gov.au/eplan/'
};
const REDLAND_SITE_COVERAGE_SOURCE = {
  label: 'Redland design and siting guide',
  url: 'https://www.redland.qld.gov.au/files/assets/public/v/1/planning-and-development/documents/redland-city-plan-documents/fact-sheets-for-redland-city-plan/fact_sheet_-_qdc_dwelling_house_domestic_outbuildings_domestic_addition_and_dual_occupancies.pdf#page=5'
};
const QDC_SITE_COVERAGE = {
  percent: 50,
  detail: 'QDC MP 1.1 or MP 1.2, A3, where applicable. Check local provisions and approved plans.',
  summaryDetail: 'QDC benchmark, subject to local provisions.',
  source: QDC_SITE_COVERAGE_SOURCE
};

function resolveReportSiteCoverage({ regime, areaSqm, context }) {
  const hasArea = Number.isFinite(areaSqm) && areaSqm > 0;
  const labels = [context?.zoneLabel, ...(context?.labels || [])].filter(Boolean).join(' | ');
  const rule = (percent, detail, source, clause) => ({ percent, detail, source, clause });

  switch (regime) {
    case 'standard-lot':
      return {
        ...rule(50, 'QDC MP 1.2 A3 sets the general benchmark. City Plan Dwelling house code AO7 applies where an approved building envelope or development footprint plan governs.', BCC_DWELLING_HOUSE_SOURCE, 'City Plan · 9.3.7 AO7'),
        summaryDetail: 'QDC baseline. City Plan AO7 applies to approved envelopes and footprint plans.',
        benchmark: 'Site-specific footprint where an approved building envelope or development footprint plan applies.'
      };
    case 'small-lot': {
      if (!hasArea) break;
      if (areaSqm < 180) return {
        ...rule(55, 'City Plan AO19. An approved development footprint plan may set a different limit.', BCC_SMALL_LOT_SOURCE, 'City Plan · 9.3.8 AO19'),
        referenceUrl: `${BCC_SMALL_LOT_AMENDMENT_URL}#page=66`,
        benchmark: '55% for lots under 180 m², or as set by an approved development footprint plan.'
      };
      const percent = areaSqm < 200 ? 80 : areaSqm < 300 ? 70 : areaSqm < 400 ? 60 : 50;
      return {
        ...rule(percent, 'City Plan AO8. Check any applicable neighbourhood plan and approved building envelope.', BCC_SMALL_LOT_SOURCE, 'City Plan · 9.3.8 AO8'),
        benchmark: '80% for 180–<200 m², 70% for 200–<300 m², 60% for 300–<400 m², and 50% from 400 m².'
      };
    }
    case 'scrc-residential':
    case 'scrc-rural':
    case 'scrc-rural-residential':
    case 'srrc-low':
    case 'srrc-lowMedium':
    case 'srrc-township':
    case 'srrc-rural':
    case 'srrc-ruralResidential':
      return QDC_SITE_COVERAGE;
    case 'gccc-low':
    case 'gccc-low-small':
      return rule(50, 'Gold Coast Low density residential zone code RO2 for a dwelling house.', GOLD_COAST_SITE_COVERAGE_SOURCE, '6.2.1 · RO2');
    case 'gccc-lowMedium':
    case 'gccc-lowMedium-small': {
      const source = GOLD_COAST_SITE_COVERAGE_SOURCE;
      if (hasArea && areaSqm >= 400) {
        return rule(50, 'Gold Coast City Plan Table 6.2.2-3 for houses up to 12 m on lots of at least 400 m². Rear lots also have a 50% limit under RO2.', source, 'Table 6.2.2-3 / RO2');
      }
      return {
        value: '60% or 50%',
        detail: 'Table 6.2.2-3 gives 60% for houses up to 12 m on lots under 400 m². The limit is 50% on lots of at least 400 m² or for houses on rear lots.',
        source,
        clause: 'Table 6.2.2-3 / RO2'
      };
    }
    case 'gccc-medium':
    case 'gccc-medium-small':
    case 'gccc-high':
    case 'gccc-high-small': {
      if (!hasArea) break;
      const smallLotLimit = regime.startsWith('gccc-high') ? 70 : 60;
      return rule(areaSqm < 400 ? smallLotLimit : 50, 'Gold Coast City Plan zone code AO2 for a dwelling house. Check overlays and approved plans.', GOLD_COAST_SITE_COVERAGE_SOURCE, 'Zone code AO2');
    }
    case 'logan-lowAcreage':
      return rule(20, 'Logan dwelling house code AO3, Acreage precinct.', LOGAN_SITE_COVERAGE_SOURCE, '9.3.2 · AO3(c)');
    case 'logan-lowSmallAcreage':
      return rule(35, 'Logan dwelling house code AO3, Small acreage precinct.', LOGAN_SITE_COVERAGE_SOURCE, '9.3.2 · AO3(b)');
    case 'logan-low':
      if (/\bsmall[\s-]+lot\b/i.test(labels)) return rule(60, 'Logan dwelling house code AO3, Small lot precinct.', LOGAN_SITE_COVERAGE_SOURCE, '9.3.2 · AO3(a)');
      if (/\bsmall[\s-]+acreage\b/i.test(labels)) return rule(35, 'Logan dwelling house code AO3, Small acreage precinct.', LOGAN_SITE_COVERAGE_SOURCE, '9.3.2 · AO3(b)');
      if (/\bacreage\b/i.test(labels)) return rule(20, 'Logan dwelling house code AO3, Acreage precinct.', LOGAN_SITE_COVERAGE_SOURCE, '9.3.2 · AO3(c)');
      if (/\b(?:large suburban|suburban|village)\b/i.test(labels)) return rule(50, 'Logan Low density residential zone code for the identified precinct.', LOGAN_LOW_DENSITY_SITE_COVERAGE_SOURCE, '6.2.5 · AO18 / AO24 / AO26');
      return {
        value: '20%, 35%, 50% or 60%',
        detail: 'Confirm the mapped precinct. Acreage is 20%, Small acreage 35%, suburban or village 50% and Small lot 60%.',
        source: LOGAN_LOW_DENSITY_SITE_COVERAGE_SOURCE,
        clause: '6.2.5 · Site cover by precinct'
      };
    case 'logan-lowMedium':
      if (/\bapartment precinct\b/i.test(labels)) return rule(45, 'Logan Low-medium density residential zone code AO9, Apartment precinct.', LOGAN_LOW_MEDIUM_SITE_COVERAGE_SOURCE, '6.2.7 · AO9');
      if (/\btownhouse precinct\b/i.test(labels)) return rule(60, 'Logan Low-medium density residential zone code AO10, Townhouse precinct.', LOGAN_LOW_MEDIUM_SITE_COVERAGE_SOURCE, '6.2.7 · AO10');
      return {
        value: '45% or 60%',
        detail: 'Logan Low-medium density residential zone code AO9 and AO10 give 45% in the Apartment precinct and 60% in the Townhouse precinct. Confirm which precinct applies.',
        source: LOGAN_LOW_MEDIUM_SITE_COVERAGE_SOURCE,
        clause: '6.2.7 · AO9 / AO10'
      };
    case 'logan-emerging':
    case 'logan-environmental':
    case 'logan-rural':
    case 'logan-ruralResidential':
      return { areaLimitSqm: 700, detail: 'Logan dwelling house code AO3(d) sets an area cap for this zone.', source: LOGAN_SITE_COVERAGE_SOURCE, clause: '9.3.2 · AO3(d)' };
    case 'mbrc-coastal':
    case 'mbrc-suburban':
      if (context?.route === regime.slice('mbrc-'.length)) {
        return rule(50, 'Moreton Bay site cover provision for the identified residential precinct.', MBRC_SITE_COVERAGE_SOURCE, 'Site cover by precinct');
      }
      if (context?.route === 'general-residential') {
        const urbanLimit = hasArea ? (areaSqm <= 300 ? 75 : areaSqm <= 400 ? 70 : 60) : null;
        const options = [...new Set([50, 60, urbanLimit].filter(Number.isFinite))];
        return {
          value: options.map(percent => `${percent}%`).join(' or '),
          detail: `Confirm the precinct. For a standard detached house up to 8.5 m, Coastal and Suburban are 50%, Next generation is 60%, and Urban is ${urbanLimit ? `${urbanLimit}% for this lot area` : 'based on lot area'}. See RAD5 and Tables 9.3.1.8–9.3.1.9.`,
          source: MBRC_SITE_COVERAGE_SOURCE,
          clause: 'RAD5 · Tables 9.3.1.8–9.3.1.9'
        };
      }
      break;
    case 'mbrc-nextgen':
      if (context?.hasEmerging) {
        if (!context.hasTransition) break;
        return rule(60, 'RAD5 and Table 9.3.1.8 apply to developed lots in the Transition precinct. 60% is the benchmark for a standard detached house up to 8.5 m building height.', MBRC_SITE_COVERAGE_SOURCE, 'Table 9.3.1.8');
      }
      return rule(60, 'Table 9.3.1.8 benchmark for standard detached houses up to 8.5 m building height. Other designs and heights require a check.', MBRC_SITE_COVERAGE_SOURCE, 'Table 9.3.1.8');
    case 'mbrc-caboolture-west-nextgen':
      return rule(60, 'Table 9.3.1.8 benchmark for standard detached houses up to 8.5 m building height. Other designs and heights require a check.', MBRC_SITE_COVERAGE_SOURCE, 'Table 9.3.1.8');
    case 'mbrc-urban': {
      if (!hasArea || context?.hasMorayfield) break;
      const percent = areaSqm <= 300 ? 75 : areaSqm <= 400 ? 70 : 60;
      return rule(percent, 'Table 9.3.1.9 benchmark for houses up to 8.5 m building height. Check the table for taller designs.', MBRC_SITE_COVERAGE_SOURCE, 'Table 9.3.1.9');
    }
    case 'mbrc-rural-residential': {
      if (!hasArea) break;
      const detail = 'Moreton Bay limit for total roofed area in the Rural residential zone or Caboolture West Rural living precinct.';
      const clause = 'Rural residential · site cover';
      if (areaSqm < 1500) return rule(50, detail, MBRC_SITE_COVERAGE_SOURCE, clause);
      if (areaSqm <= 3000) return { areaLimitSqm: 750, detail, source: MBRC_SITE_COVERAGE_SOURCE, clause };
      if (areaSqm <= 6000) return rule(25, detail, MBRC_SITE_COVERAGE_SOURCE, clause);
      return { areaLimitSqm: 1500, detail, source: MBRC_SITE_COVERAGE_SOURCE, clause };
    }
    case 'rcc-ldr2':
      return rule(30, 'Redland City Plan alternative site cover provision for the LDR2 precinct.', REDLAND_SITE_COVERAGE_SOURCE, 'Site cover · LDR2');
    case 'rcc-ldr4':
    case 'rcc-ldr5':
      return QDC_SITE_COVERAGE;
    case 'rcc-default':
      if (/\bLDR\s*[-–]?\s*[13]\b/i.test(labels)) {
        return rule(30, 'Redland City Plan alternative site cover provision for the identified precinct.', REDLAND_SITE_COVERAGE_SOURCE, 'Site cover · LDR1–LDR3');
      }
      return { value: '30% or 50%', detail: 'Redland’s design and siting guide gives 30% for LDR1–LDR3. The 50% QDC benchmark applies where the QDC governs.', source: REDLAND_SITE_COVERAGE_SOURCE, clause: 'Site cover by precinct' };
  }
  return { value: 'Check planning scheme', detail: 'Confirm the applicable dwelling house site cover provision and any approved development footprint.' };
}

export function reportCadastralLotArea(qscfData, lot) {
  const lotPlan = qscfCompactLotPlan(lot);
  const parcel = qscfData?.parcel;
  if (lotPlan && qscfData?.ok && qscfData.parcelPartCount === 1 && qscfCompactLotPlan(parcel?.lotplan) === lotPlan) {
    const area = Number(parcel.statedarea);
    const unit = String(parcel.statedareaunit || '').trim();
    if (Number.isFinite(area) && area > 0) {
      if (/^square met(?:er|re)s?$/i.test(unit)) return area;
      if (/^hectares?$/i.test(unit)) return area * 10000;
    }
  }
  return null;
}

function reportSiteCoverageValue(coverage, lotAreaSqm) {
  const hasLotArea = Number.isFinite(lotAreaSqm) && lotAreaSqm > 0;
  const format = value => value.toLocaleString('en-AU', { maximumFractionDigits: 2 });
  if (Number.isFinite(coverage.areaLimitSqm)) {
    const areaLabel = `${format(coverage.areaLimitSqm)} m² cap`;
    if (!hasLotArea) return areaLabel;
    if (coverage.areaLimitSqm > lotAreaSqm) return `${areaLabel} (larger than the lot)`;
    return `Approx. ${format(coverage.areaLimitSqm / lotAreaSqm * 100)}% (${areaLabel})`;
  }
  const value = coverage.value ?? `${coverage.percent}%`;
  if (Number.isFinite(coverage.percent) && hasLotArea) {
    const coverArea = (lotAreaSqm * coverage.percent / 100).toLocaleString('en-AU', { maximumFractionDigits: 1 });
    return `${value} (approx. ${coverArea} m²)`;
  }
  return value;
}

const REPORT_QDC_DOCUMENTS = {
  '1.1': { url: 'https://www.hpw.qld.gov.au/__data/assets/pdf_file/0010/4303/mp1-1.pdf', a2: 11, a3: 13 },
  '1.2': { url: 'https://www.housing.qld.gov.au/__data/assets/pdf_file/0012/4305/mp1-2.pdf', a2: 9, a3: 11 }
};

function buildSetbackReferences(results, rows, coverage, lotAreaSqm, primarySource) {
  const references = [];
  const makeRow = (item, clause, benchmark, url) => ({ item, clause, benchmark, url });
  const areaPart = Number.isFinite(lotAreaSqm) && lotAreaSqm > 0 ? (lotAreaSqm < 450 ? '1.1' : '1.2') : null;
  const reportPart = /\bMP (1\.[12])\b/.exec(results.sourceLabel || '')?.[1];
  const road = rows.find(row => /\b(?:road|primary street)\b/i.test(row.boundary || row.label) &&
    ((reportPart === '1.2' && row.value === '6 m') || /^QDC MP 1\.1\s*\/\s*MP 1\.2$/.test(row.value)));
  const roadPart = reportPart || areaPart;
  if (road && roadPart) {
    const benchmark = roadPart === '1.2'
      ? '6 m for detached houses. Adjoining-house and corner-lot provisions may apply.'
      : '3 m on access streets or 4 m on collector streets. Check the street type and corner-lot rules.';
    references.push(makeRow('Road frontage', `QDC MP ${roadPart} · ${roadPart === '1.1' ? 'Table A1' : 'A1(a)'}`, benchmark,
      `${REPORT_QDC_DOCUMENTS[roadPart].url}#page=6`));
  }

  const sideRear = rows.find(row => /\b(?:side|rear)\b/i.test(row.boundary || row.label) &&
    /\bQDC (?:Table A2|A2\(a\)|MP 1\.2 (?:side\/rear height band|2 m plus))/.test(row.detail));
  const sidePart = /\bMP (1\.[12])\b/.exec(sideRear?.detail || '')?.[1] || reportPart || areaPart;
  if (sideRear && sidePart) {
    const frontage = results.dimensions?.frontage ?? results.dimensions?.width;
    const band = Number.isFinite(frontage) && frontage > 0 ? qdcNarrowFrontageRow(frontage) : null;
    const tableApplies = /\bTable A2\b/.test(sideRear.detail);
    let benchmark;
    if (Number.isFinite(results.wallHeight) && results.wallHeight > 7.5) {
      benchmark = '2 m plus 0.5 m per 3 m, or part of 3 m, above 7.5 m.';
    } else if (tableApplies && band) {
      benchmark = `${band.label} frontage: ${band.low} m up to 4.5 m high, or ${band.mid} m above 4.5 m and up to 7.5 m high.`;
    } else if (!tableApplies) {
      benchmark = 'Standard bands: 1.5 m up to 4.5 m high, or 2 m above 4.5 m and up to 7.5 m high.';
    }
    if (benchmark) references.push(makeRow(sideRear.boundary || sideRear.label,
      `QDC MP ${sidePart} · ${tableApplies ? 'Table A2' : 'A2'}`,
      benchmark, `${REPORT_QDC_DOCUMENTS[sidePart].url}#page=${REPORT_QDC_DOCUMENTS[sidePart].a2}`));
  }

  for (const row of rows) {
    if (!row.reference) continue;
    const { item, clause, benchmark, url } = row.reference;
    references.push(makeRow(item || row.boundary || row.label, clause, benchmark, url || primarySource?.url));
  }

  const mbrcTable = /^MBRC Dwelling house code (Table 9\.3\.1\.[3-7])$/.exec(results.sourceLabel || '')?.[1];
  const front = rows.find(row => row.boundary === 'Primary frontage');
  if (mbrcTable && front && results.context?.route && results.context.route !== 'general-residential' && !results.context.hasMorayfield) {
    references.push(makeRow('Primary frontage', `Moreton Bay · ${mbrcTable}`,
      `${front.value} to the wall for the selected wall-height band.`, primarySource?.url));
  }

  const bccStandardLot = results.regime === 'standard-lot';
  if (coverage.source === QDC_SITE_COVERAGE_SOURCE || bccStandardLot) {
    const coverPart = bccStandardLot ? '1.2' : areaPart || reportPart;
    const doc = REPORT_QDC_DOCUMENTS[coverPart];
    references.push(makeRow(bccStandardLot ? 'Site cover baseline' : 'Site cover', coverPart ? `QDC MP ${coverPart} · A3` : 'QDC MP 1.1 / 1.2 · A3',
      'Up to 50% of the lot for buildings and structures with impervious roofs, where this provision applies.',
      doc ? `${doc.url}#page=${doc.a3}` : QDC_SITE_COVERAGE_SOURCE.url));
  }
  if (coverage.clause) {
    const coverSource = coverage.source || primarySource;
    const limit = coverage.benchmark || coverage.value || (coverage.areaLimitSqm
      ? `${coverage.areaLimitSqm.toLocaleString('en-AU')} m² cap`
      : `${coverage.percent}% of lot area`);
    references.push(makeRow('Site cover', coverage.clause, limit, coverage.referenceUrl || coverSource?.url));
  }
  return references;
}

function renderSetbackReferenceTable(references) {
  return `<table class="report-setback-reference" aria-label="Planning reference excerpts">
    <thead><tr><th scope="col">Source provision</th><th scope="col">Published benchmark</th></tr></thead>
    <tbody>${references.map(row => `<tr><th scope="row">${htmlEsc(row.item)}
      <small>${row.url ? `<a href="${htmlEsc(row.url)}" target="_blank" rel="noopener">${htmlEsc(row.clause)}</a>` : htmlEsc(row.clause)}</small>
      </th><td>${htmlEsc(row.benchmark)}</td></tr>`).join('')}</tbody>
  </table>`;
}

function reportSetbackCondition(detail) {
  return String(detail ?? '')
    .replace(/(QDC Table A2) narrow frontage band .+?(?=\.(?:\s|$)|$)/i, '$1')
    .replace(/ - narrow frontage:.*$/i, '');
}

function buildSetbackReportPage(results, qscfData, lot) {
  const contextRow = /^(?:lot metrics|lot area|estimated lot width|planning context|wall height(?: used)?|narrow (?:lots?|frontage)|width trigger)$/i;
  const rows = (results?.rows || []).filter(row => !contextRow.test(row.boundary || row.label));
  const notes = results?.notes || [];
  const primarySource = results?.sourceLabel ? { label: results.sourceLabel, url: results.sourceUrl } : results?.sources?.[0];
  const visibleSources = [primarySource].filter(Boolean);
  let coverage;
  let references = [];
  const hasResults = rows.length > 0;
  if (hasResults) {
    const lotAreaSqm = reportCadastralLotArea(qscfData, lot) ?? results.areaSqm;
    coverage = resolveReportSiteCoverage({ ...results, areaSqm: lotAreaSqm });
    references = buildSetbackReferences(results, rows, coverage, lotAreaSqm, primarySource);
    rows.push({ boundary: 'Allowed site coverage', value: reportSiteCoverageValue(coverage, lotAreaSqm),
      detail: coverage.detail, summaryDetail: coverage.summaryDetail, siteCoverage: true });
    const specificQdcSource = coverage.source === QDC_SITE_COVERAGE_SOURCE && /^Queensland Development Code MP 1\.[12]$/.test(primarySource?.label);
    if (coverage.source && coverage.source.url !== primarySource?.url && !specificQdcSource) visibleSources.push(coverage.source);
  }
  const sourceLink = source => source.url
    ? `<a href="${htmlEsc(source.url)}" target="_blank" rel="noopener">${htmlEsc(source.label)}</a>`
    : htmlEsc(source.label);
  const extraSources = [...(results?.sources || []), coverage?.source].filter(source =>
    source && !visibleSources.some(visible => visible.url === source.url && visible.label === source.label));
  const context = ['Indicative', results?.classLabel].filter(Boolean);
  if (Number.isFinite(results?.wallHeight)) {
    context.push(`${results.wallHeight.toLocaleString('en-AU')} m wall height`);
  }
  const tableRows = rows.map(row => {
    const detail = reportSetbackCondition(row.detail);
    const label = row.boundary || row.label;
    const summary = row.summaryDetail ?? detail.replace(/^For wall height [\d.]+ m\.\s*/i, '').replace(/^QDC Table A2\.$/i, '');
    return { ...row, label, detail, summary };
  });
  const extraNotes = [
    ...tableRows.filter(row => row.detail && row.detail !== row.summary).map(row => `${row.label}: ${row.detail}`),
    ...notes
  ];
  const referenceTable = references.length ? renderSetbackReferenceTable(references) : '';
  const separateReferencePage = !!referenceTable && (tableRows.length > 7 ||
    tableRows.reduce((length, row) => length + String(row.summary).length, 0) > 750);

  return {
    id: 'setbacks',
    title: 'Setbacks',
    kind: 'setbacks',
    summaryNote: hasResults ? 'Setbacks and site coverage' : 'Results unavailable for this parcel',
    referencePage: separateReferencePage ? {
      id: 'setback-references', title: 'Setback references', kind: 'setbacks', summary: false,
      html: referenceTable
    } : null,
    html: [
      hasResults ? `<p class="report-setback-context">${htmlEsc(context.join(' · '))}</p>
        <table class="report-setback-table" aria-label="Indicative setbacks and site coverage">
          <thead><tr><th scope="col">Item</th><th scope="col">Result</th></tr></thead>
          <tbody>${tableRows.map(row => `<tr${row.siteCoverage ? ' class="report-site-cover"' : ''}>
            <th scope="row">${htmlEsc(row.label)}</th>
            <td><strong>${htmlEsc(row.value)}</strong>${row.summary ? `<small>${htmlEsc(row.summary)}</small>` : ''}</td></tr>`).join('')}</tbody>
        </table>` : `<p>${htmlEsc(notes[0] || 'Setback results are unavailable for this parcel.')}</p>`,
      visibleSources.length || separateReferencePage ? `<p class="report-setback-sources">${[
        ...visibleSources.map(sourceLink),
        ...(separateReferencePage ? ['<a href="#setback-references">View setback references</a>'] : [])
      ].join(' · ')}</p>` : '',
      referenceTable && !separateReferencePage ? `<section class="report-setback-reference-section"><h2>Planning reference</h2>${referenceTable}</section>` : '',
      hasResults && (extraNotes.length || extraSources.length) ? `<details class="report-setback-details">
        <summary>Calculation notes</summary>
        ${extraNotes.length ? `<ul>${extraNotes.map(note => `<li>${htmlEsc(note)}</li>`).join('')}</ul>` : ''}
        ${extraSources.length ? `<p class="report-setback-sources">${extraSources.map(sourceLink).join(' · ')}</p>` : ''}
      </details>` : ''
    ].join('')
  };
}

export function composeLandscapePropertyReport({
      title,
      address,
      lot,
      area,
      propertyClass,
      council,
      generatedAt,
      baseShot,
      shots,
      detailPages,
      setbackResults,
      qscfData,
      hasFlood,
      floodUrl,
      floodAuthority,
      renderScale,
      planningLink,
      daSearchUrl
    }){
      const esc=htmlEsc;
      const scaleHTML=typeof renderScale==="function" ? renderScale : (shot=>shot?.scaleText ? `<div class="map-scale">${esc(shot.scaleText)}</div>` : "");
      const makePlanningLink=typeof planningLink==="function" ? planningLink : (()=>null);
      const showFloodWise=hasFlood===true && !!floodUrl;
      const resolvedAddress=formatReportAddress(address);
      const safeAddress=resolvedAddress || (lot && lot!=="--" ? `Lot ${lot}, ${council}` : "Property report");
      const displayAddress=resolvedAddress || "Address unavailable";
      const currentDaSearchUrl=daSearchUrl||buildDevelopmentApplicationSearchUrl({council,address:resolvedAddress,lot});
      const when=generatedAt.toLocaleString("en-AU",{day:"numeric",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false});
      const logoBlack="./images/lot-companion-logo-black.png";
      const logoWhite="./images/lot-companion-logo-white.png";
      const brandIcon="./images/lot-companion-icon.png";
      const titlePageBackground="<img class='report-title-background' src='./images/PDF%20background.png' alt=''>";
      const reportArea=qscfData?.ok && qscfData?.parcel ? qscfFormatArea(qscfData.parcel) : area;
      const suppliedDetailPages=Array.isArray(detailPages)?detailPages.filter(page=>page&&page.title):[];
      const supplementalPages=suppliedDetailPages.map((page,index)=>({
        ...page,
        id:page.id||`detail-${slug(page.title)||index+1}`
      }));
      if(setbackResults!==undefined){
        const setbacks=buildSetbackReportPage(setbackResults,qscfData,lot);
        supplementalPages.unshift(setbacks, ...[setbacks.referencePage].filter(Boolean));
      }
      const scopedReportShots=(Array.isArray(shots)?shots:[])
        .filter(Boolean)
        .map(shot=>({...shot,mappingScope:propertyReportMappingScope(shot)}));
      const localReportShots=scopedReportShots.filter(shot=>shot.mappingScope!=="state");
      const stateReportShots=scopedReportShots.filter(shot=>shot.mappingScope==="state");
      const reportShots=[...localReportShots,...stateReportShots];
      const mappingSections=[
        {id:"local-mapping",title:"Local Mapping",shots:localReportShots},
        {id:"state-mapping",title:"State Mapping",shots:stateReportShots}
      ];
      const totalPages=2+supplementalPages.length+(showFloodWise?1:0)+reportShots.length+mappingSections.length+1;
      let pageNumber=0;
      const coverAddress=(()=>{
        const parts=String(safeAddress).match(/^(.+?\b(?:Street|St|Road|Rd|Avenue|Ave|Drive|Dr|Court|Ct|Crescent|Cres|Place|Pl|Lane|Ln|Terrace|Tce|Highway|Hwy))[,\s]+(.+)$/i);
        return parts ? `${esc(parts[1])}<br>${esc(parts[2])}` : esc(safeAddress);
      })();
      const pageHeader=()=>`<header class="page-header"><img src="${logoBlack}" alt="Lot Companion"><div>${esc(safeAddress)} - ${esc(when)}</div></header>`;
      const pageFooter=()=>{
        pageNumber+=1;
        return `<footer class="page-footer"><span>Generated by Lot Companion. Confirm against the current planning scheme and authoritative datasets before relying on this report.</span><span>Page ${pageNumber} / ${totalPages}</span></footer>`;
      };
      const out=[];
      out.push("<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>",esc(title),"</title>",
        "<link rel='icon' type='image/png' sizes='512x512' href='./images/lot-companion-icon.png?v=20260828-report-favicon'>",
        "<link rel='shortcut icon' type='image/x-icon' href='./Favicon.ico?v=20260828-report-favicon'>",
        "<link rel='apple-touch-icon' href='./images/lot-companion-icon.png?v=20260828-report-favicon'>");
      out.push("<style>",
        "@page{size:A4 landscape;margin:0}",
        ":root{--ink:#050505;--muted:#60646b;--line:#aeb2b8;--blue:#2054d4;--paper:#fff}",
        "@font-face{font-family:'Hanken Grotesk';font-style:normal;font-weight:300 900;font-display:swap;src:url('./fonts/hanken-grotesk-latin.woff2') format('woff2')}@font-face{font-family:'Hanken Grotesk';font-style:italic;font-weight:300 900;font-display:swap;src:url('./fonts/hanken-grotesk-italic-latin.woff2') format('woff2')}",
        "*{box-sizing:border-box}html,body{margin:0;padding:0;background:#e7e8ea;color:var(--ink);font-family:'Hanken Grotesk',Arial,sans-serif;line-height:1.22}body{padding:12mm 0}a{color:inherit}",
        ".report-page{position:relative;width:297mm;height:210mm;margin:0 auto 12mm;background:var(--paper);overflow:hidden;break-after:page;page-break-after:always;box-shadow:0 4mm 12mm rgba(0,0,0,.18);padding:10mm 10mm 13mm;display:grid;grid-template-rows:13mm minmax(0,1fr) 8mm}",
        ".report-page:last-child{break-after:auto;page-break-after:auto}",
        ".cover-page,.mapping-section-page{isolation:isolate}",
        ".report-title-background{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1;pointer-events:none}",
        ".cover-title,.mapping-section-title{text-shadow:0 1px 3px #000,0 0 8px rgba(0,0,0,.8)}",
        ".cover-page{padding:10mm 11mm 13mm;background:#000;color:#fff;grid-template-rows:18mm minmax(0,1fr) 30mm}",
        ".cover-head{display:flex;justify-content:space-between;align-items:flex-start;font-size:8px;color:#b8b8b8}.cover-head img{display:block;width:34mm;height:auto}",
        ".cover-title{align-self:center;max-width:152mm;margin-bottom:9mm}.cover-title h1{margin:0;font-size:30px;line-height:1.05;font-weight:800;letter-spacing:-.5px}.cover-rule{width:10mm;height:1mm;margin:8mm 0 6mm;background:#fff}.cover-tagline{margin:0;font-size:18px;font-weight:400;color:#ededed}",
        ".cover-credits{display:grid;grid-template-columns:10mm auto;grid-auto-rows:10mm;align-items:center;column-gap:2mm;font-size:9px;color:#bdbdbd}.cover-credit-icon{width:9mm;height:9mm;border-radius:50%;display:grid;place-items:center;background:#fff;color:#000;font-size:17px;font-weight:800}.cover-credit-icon.brand{border-radius:1.5mm;background:var(--blue);overflow:hidden}.cover-credit-icon.brand img{width:100%;height:100%;object-fit:cover}.cover-credits strong{display:block;color:#fff;font-size:10px;line-height:1.05}",
        ".mapping-section-page{padding:10mm 11mm 13mm;background:#000;color:#fff;grid-template-rows:18mm minmax(0,1fr) 8mm}.mapping-section-head{display:flex;justify-content:space-between;align-items:flex-start;font-size:8px;color:#b8b8b8}.mapping-section-head img{display:block;width:34mm;height:auto}.mapping-section-title{align-self:center;max-width:180mm;margin-bottom:9mm}.mapping-section-title h1{margin:0;font-size:38px;line-height:1;font-weight:800;letter-spacing:-.6px}.mapping-section-page .page-footer{border-top:.25mm solid #303030}",
        ".page-header{display:flex;justify-content:space-between;align-items:flex-start;gap:10mm;font-size:8px;font-weight:700;white-space:nowrap}.page-header img{display:block;width:32mm;height:auto}.page-header div{padding-top:2.5mm;text-align:right;overflow:hidden;text-overflow:ellipsis}",
        ".page-footer{position:absolute;left:0;right:0;bottom:0;height:10mm;padding:0 10mm;display:flex;align-items:center;justify-content:space-between;gap:8mm;background:#000;color:#fff;font-size:7.5px;font-weight:400}.page-footer span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.page-footer span:last-child{flex:0 0 auto}",
        ".page-content{min-height:0;display:flex;flex-direction:column}.page-title{margin:3.5mm 0 3mm;font-size:23px;line-height:1;font-weight:800;letter-spacing:-.25px}",
        ".property-meta{margin-bottom:3.5mm;font-size:10px}.badges{display:flex;align-items:center;gap:1.5mm;margin-bottom:2.5mm}.badge-pill{display:inline-flex;align-items:center;min-height:6mm;border:.35mm solid #767b82;border-radius:4mm;padding:.6mm 2.2mm;background:#fff;font-size:9px;white-space:nowrap}.property-kv{display:flex;flex-direction:column;gap:1.6mm}",
        ".property-map{position:relative;min-height:0;flex:1;margin-top:3.5mm;overflow:hidden;background:#e8eaed}.property-map-static{display:block;width:100%;height:100%;object-fit:cover}.property-map .map-scale{position:absolute;right:3mm;bottom:2.5mm;margin:0;padding:1mm 1.6mm;border-radius:1mm;background:rgba(255,255,255,.88);font-size:7.5px;font-weight:500;color:#111}",
        ".summary-page .page-title{margin-top:6mm;margin-bottom:6mm}.summary-grid{display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:column;grid-template-rows:repeat(var(--summary-rows),14mm);align-content:start;gap:0 3mm;min-height:0;flex:1;padding-bottom:2mm}.summary-item{position:relative;display:flex;flex-direction:column;justify-content:center;min-width:0;padding:1.4mm 9mm 1.4mm 2mm;border:.3mm solid var(--line);border-bottom:0;text-decoration:none;background:#fff;overflow:hidden}.summary-item.column-end,.summary-item:last-child{border-bottom:.3mm solid var(--line)}.summary-title{font-size:11px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.summary-count{font-size:8px;font-weight:500}.summary-note{font-size:8px;color:#4c5056;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.summary-chevron{position:absolute;right:3mm;top:50%;width:2.5mm;height:2.5mm;border-top:.55mm solid #111;border-right:.55mm solid #111;transform:translateY(-50%) rotate(45deg)}.summary-empty{padding:5mm;border:.3mm solid var(--line);font-size:11px}",
        ".overlay-page .page-title{margin-top:5mm;margin-bottom:4mm}.overlay-actions{display:flex;gap:2mm;margin-bottom:3mm}.action-link{display:inline-flex;align-items:center;min-height:6mm;padding:.8mm 2.4mm;border:.3mm solid #777;border-radius:4mm;text-decoration:none;font-size:8px;font-weight:700;background:#fff}.overlay-layout{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(55mm,.8fr);gap:4mm;min-height:0;flex:1}.overlay-map{position:relative;min-height:0;overflow:hidden;background:#e8eaed}.overlay-map>img{display:block;width:100%;height:100%;object-fit:cover}.overlay-map .map-scale{position:absolute;right:3mm;bottom:2.5mm;margin:0;padding:1mm 1.6mm;border-radius:1mm;background:rgba(255,255,255,.9);font-size:7.5px;color:#111}.report-panzoom{touch-action:none;cursor:grab;outline:none}.report-panzoom.is-dragging{cursor:grabbing}.report-panzoom:focus-visible{box-shadow:0 0 0 .8mm rgba(32,84,212,.55)}.report-panzoom-image{transform-origin:0 0;will-change:transform;user-select:none;-webkit-user-drag:none}.panzoom-hint{position:absolute;z-index:3;left:2.5mm;top:2.5mm;padding:1.2mm 1.7mm;border-radius:2mm;background:rgba(255,255,255,.92);box-shadow:0 .7mm 2.5mm rgba(0,0,0,.15);font-size:7px;font-weight:700;pointer-events:none}.panzoom-controls{position:absolute;z-index:4;right:2.5mm;top:2.5mm;display:flex;align-items:center;gap:.8mm;padding:1mm;border-radius:2mm;background:rgba(255,255,255,.94);box-shadow:0 .7mm 2.5mm rgba(0,0,0,.18)}.panzoom-controls button{width:7mm;height:7mm;padding:0;border:.3mm solid #8d9299;border-radius:1.5mm;background:#fff;color:#111;font:800 13px/1 'Hanken Grotesk',Arial,sans-serif;cursor:pointer}.panzoom-controls button:hover,.panzoom-controls button:focus-visible{border-color:#2054d4;background:#eef3ff}.panzoom-controls .panzoom-reset{width:auto;min-width:12mm;padding:0 1.6mm;font-size:7px}.panzoom-level{min-width:10mm;text-align:center;font-size:7px;font-weight:800}",
        ".legend-panel{min-height:0;padding:3mm;border:.3mm solid var(--line);overflow-wrap:anywhere;overflow-x:hidden;overflow-y:auto;scrollbar-gutter:stable;font-size:9px}.legend-heading{position:sticky;top:-3mm;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:3mm;margin:-3mm -3mm 2mm;padding:2.2mm 3mm;background:#fff;border-bottom:.3mm solid var(--line);font-size:9px}.legend-heading span{color:var(--muted);font-size:7px;font-weight:500}.legend-panel .leg{font-size:8px;line-height:1.3}.legend-panel .row{display:flex;align-items:center;gap:2mm;margin:1.5mm 0}.legend-panel .swbox{display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;width:5mm;height:4.5mm;padding:.3mm;border:.3mm solid #9aa0a6;border-radius:.8mm;overflow:hidden;background:#fff}.legend-panel .swbox img,.legend-panel .swbox svg,.legend-panel .swbox canvas{width:100%;height:100%;display:block;object-fit:contain}.dense-legend .leg{font-size:7.2px;line-height:1.2}.dense-legend .row{margin:.9mm 0}.note{display:block;margin:0 0 3mm;padding:2.5mm;border-radius:2mm;background:#f1f2f4;font-size:9px;font-weight:700}",
        ".detail-panel{min-height:0;overflow-y:auto;padding:3mm;border:.3mm solid var(--line);overflow-wrap:anywhere;font-size:9px}.detail-panel table{width:100%;border-collapse:collapse}.detail-panel th,.detail-panel td{padding:2mm;border-top:.3mm solid var(--line);vertical-align:top;text-align:left}.detail-panel tbody th{width:30%;color:var(--muted)}.detail-panel thead th{width:auto;color:var(--ink)}.detail-panel section+section{margin-top:3mm}.detail-panel p{margin:0 0 3mm}.detail-panel ul{margin:2mm 0;padding-left:6mm}.detail-panel li{margin:1.5mm 0}.detail-panel a{font-weight:700}",
        ".setback-page{break-inside:avoid-page}.setback-page .page-title{flex:0 0 auto;margin:5mm 0 2mm}.setback-page .detail-panel{width:100%;max-width:205mm;padding:0;border:0;font-size:11px;line-height:1.3}",
        ".setback-page .report-setback-context{margin:0 0 4mm;color:#515b6b}.setback-page .report-setback-table{table-layout:fixed;border-bottom:1px solid #d6dde6}.setback-page .report-setback-table th,.setback-page .report-setback-table td{padding:2.1mm 2.75mm;border-top:1px solid #d6dde6;overflow-wrap:anywhere}",
        ".setback-page .report-setback-table thead th{border-top:0;color:#515b6b;font-size:9.5px;font-weight:700}.report-setback-table thead th:first-child{width:41%}.setback-page .report-setback-table tbody th{color:var(--ink);font-weight:600}.report-setback-table td strong{font-size:12px}.report-setback-table td small{display:block;margin-top:.6mm;color:#515b6b;font-size:9.5px}.report-site-cover{background:#f2f6ff}.report-site-cover td strong{color:#173f96}",
        ".setback-page .report-setback-sources{margin:2.7mm 0 0;font-size:9.5px;color:#515b6b}.report-setback-sources a{color:#124fae;text-underline-offset:2px}.report-setback-details{margin-top:3mm;font-size:10px;color:#515b6b}.report-setback-details summary{width:fit-content;cursor:pointer}.setback-page .report-setback-details li{margin:1mm 0}",
        ".report-setback-reference-section{margin-top:5mm}.report-setback-reference-section h2{margin:0 0 2mm;font-size:13px;line-height:1.2}.setback-page .report-setback-reference{table-layout:fixed;border-bottom:1px solid #d6dde6;font-size:10px}.setback-page .report-setback-reference th,.setback-page .report-setback-reference td{padding:1.5mm 2.75mm;border-top:1px solid #d6dde6;overflow-wrap:anywhere}.setback-page .report-setback-reference thead th{border-top:0;background:#f3f5f8;color:#515b6b;font-size:9.5px}.report-setback-reference thead th:first-child{width:41%}.setback-page .report-setback-reference tbody th{color:var(--ink);font-weight:600}.report-setback-reference small{display:block;margin-top:.5mm;color:#515b6b;font-size:9px}.report-setback-reference a{color:#124fae;text-underline-offset:2px}",
        "@media print{.setback-page .report-setback-table th,.setback-page .report-setback-table td{padding-block:1.2mm}.setback-page .detail-panel:has(.report-setback-table tbody tr:nth-child(9)){max-width:none}.setback-page .report-setback-table:has(tbody tr:nth-child(9)) th,.setback-page .report-setback-table:has(tbody tr:nth-child(9)) td{padding-block:.8mm}.report-setback-table td small{line-height:1.16;margin-top:.35mm}.report-setback-details{display:none!important}}",
        ".flood-copy,.disclaimer-copy{max-width:225mm;margin-top:8mm;font-size:15px;line-height:1.5}.flood-copy p,.disclaimer-copy p{margin:0 0 5mm}.flood-link{display:inline-flex;padding:2.5mm 4mm;border-radius:5mm;background:#000;color:#fff;text-decoration:none;font-size:11px;font-weight:700}.disclaimer-lead{font-size:18px;font-weight:700}.disclaimer-list{margin:5mm 0 0;padding-left:7mm}.disclaimer-list li{margin:3mm 0}.disclaimer-foot{margin-top:7mm;padding-top:4mm;border-top:.3mm solid var(--line);font-size:10px;color:var(--muted)}",
        ".report-export-bar{position:fixed;z-index:10000;right:16px;bottom:16px}.report-export-button{min-width:170px;min-height:52px;padding:13px 20px;border:2px solid #fff;border-radius:12px;background:#2054d4;color:#fff;box-shadow:0 10px 32px rgba(0,0,0,.3),0 0 0 3px rgba(32,84,212,.28);font:800 14px/1.15 'Hanken Grotesk',Arial,sans-serif;letter-spacing:.1px;cursor:pointer;transition:transform .15s ease,background .15s ease,box-shadow .15s ease}.report-export-button:hover{transform:translateY(-2px);background:#1746bd;box-shadow:0 14px 36px rgba(0,0,0,.34),0 0 0 4px rgba(32,84,212,.32)}.report-export-button:focus-visible{outline:none;box-shadow:0 10px 32px rgba(0,0,0,.3),0 0 0 5px rgba(32,84,212,.4)}.pdf-map-hint{display:none}",
        "@media screen and (max-width:1150px){body{padding:0}.report-page{width:100%;height:70.707vw;margin:0 auto 12px}.setback-page{height:auto;min-height:70.707vw}}",
        "@media screen and (max-width:720px){.report-export-bar{right:8px;bottom:8px}}",
        "@media print{html,body{background:#fff}body{padding:0}.report-page{margin:0;box-shadow:none}.report-export-bar,.panzoom-controls,.panzoom-hint{display:none!important}.pdf-map-hint{position:absolute;z-index:4;left:2.5mm;top:2.5mm;display:block;padding:1.2mm 1.7mm;border-radius:2mm;background:rgba(255,255,255,.92);font-size:7px;font-weight:700}.property-map-static{display:block!important}.report-panzoom-image{transform:none!important}.legend-panel,.detail-panel{overflow:hidden;scrollbar-gutter:auto}.legend-heading{position:static}.legend-heading span{display:none}.dense-legend{padding:2mm}.dense-legend .legend-heading{margin:-2mm -2mm 1mm;padding:1.5mm 2mm}.dense-legend .leg{font-size:6.2px;line-height:1.08}.dense-legend .row{gap:1mm;margin:.35mm 0}.dense-legend .swbox{width:4mm;height:3.5mm}.detail-panel{font-size:7px;padding:2mm}.detail-panel th,.detail-panel td{padding:1mm}.setback-page .detail-panel{padding:0}*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}",
        "</style></head><body>"
      );
      out.push(
        "<div class='report-export-bar' role='region' aria-label='Report export options'>",
          "<button class='report-export-button' id='printStaticReport' type='button'>Print / Save PDF</button>",
        "</div>"
      );
      out.push(
        "<section class='report-page cover-page'>",
          titlePageBackground,
          "<div class='cover-head'><img src='",logoWhite,"' alt='Lot Companion'><span>",esc(when),"</span></div>",
              "<div class='cover-title'><h1>",coverAddress,"</h1><div class='cover-rule'></div><p class='cover-tagline'>Know your lot before you build.</p></div>",
          "<div class='cover-credits'>",
            "<span class='cover-credit-icon brand'><img src='",brandIcon,"' alt=''></span><span>Prepared by<strong>Lot Companion</strong></span>",
          "</div>",
        "</section>"
      );
      out.push(
        "<section class='report-page property-page' id='property'>",pageHeader(),
          "<main class='page-content'><h1 class='page-title'>Property</h1>",
            "<div class='property-meta'><div class='badges'>",
              "<span class='badge-pill'><strong>Lot/Plan:&nbsp;</strong>",esc(lot),"</span>",
              "<span class='badge-pill'><strong>Area:&nbsp;</strong>",esc(reportArea),"</span>",
                "<span class='badge-pill'><strong>Class:&nbsp;</strong>",esc(propertyClass),"</span>",
            "</div><div class='property-kv'><span><strong>Address:</strong>&nbsp; ",esc(displayAddress),"</span><span><strong>Council:</strong>&nbsp; ",esc(council),"</span></div></div>",
            "<div class='property-map report-panzoom' id='propertyMapImage' tabindex='0' role='region' aria-label='Zoomable aerial map of ",esc(safeAddress),"'><img class='property-map-static report-panzoom-image' draggable='false' src='",baseShot.dataUrl,"' alt='Aerial map of ",esc(safeAddress),"'>",scaleHTML(baseShot),"<div class='panzoom-hint'>Drag to move &middot; Scroll or pinch to zoom</div><div class='pdf-map-hint'>Use the PDF viewer's zoom and hand tool to inspect this map</div><div class='panzoom-controls' aria-label='Aerial image zoom controls'><button type='button' data-panzoom-action='out' aria-label='Zoom out'>&minus;</button><span class='panzoom-level' aria-live='polite'>100%</span><button type='button' data-panzoom-action='in' aria-label='Zoom in'>+</button><button type='button' class='panzoom-reset' data-panzoom-action='reset'>Reset</button></div></div>",
          "</main>",pageFooter(),
        "</section>"
      );
      const summaryItems=[];
      if(currentDaSearchUrl){
        summaryItems.push({title:"Development application search",note:"Open the council property and application search",href:currentDaSearchUrl,external:true});
      }
      if(showFloodWise){
        summaryItems.push({title:"FloodWise property search",note:"Open the FloodWise property search or resolved report",href:floodUrl,external:true});
      }
      supplementalPages.filter(page=>page.summary!==false).forEach(page=>summaryItems.push({
        title:page.summaryTitle||page.title,
        note:page.summaryNote||"View the property-specific information",
        href:`#${page.id}`,
        external:false
      }));
      reportShots.forEach(shot=>summaryItems.push({
        title:shot.title,
        note:shot.note||"View planning scheme",
        href:`#${shot.id}`,
        count:shot.count,
        external:false
      }));
      const summaryRows=Math.max(1,Math.ceil(summaryItems.length/2));
      out.push("<section class='report-page summary-page' id='summary'>",pageHeader(),"<main class='page-content'><h1 class='page-title'>Summary</h1>");
      if(summaryItems.length){
        out.push("<div class='summary-grid' style='--summary-rows:",summaryRows,"'>");
        summaryItems.forEach((item,index)=>{
          const countText=item.count!=null ? ` (${item.count} feature${item.count===1?"":"s"})` : "";
          const columnEnd=(index===summaryRows-1 || index===summaryItems.length-1) ? " column-end" : "";
          const externalAttrs=item.external?" target='_blank' rel='noopener'":"";
          out.push("<a class='summary-item",columnEnd,"' href='",esc(item.href),"'",externalAttrs,"><span class='summary-title'>",esc(item.title),"<span class='summary-count'>",esc(countText),"</span></span><span class='summary-note'>",esc(item.note),"</span><span class='summary-chevron' aria-hidden='true'></span></a>");
        });
        out.push("</div>");
      }else{
        out.push("<div class='summary-empty'>No overlays intersect this parcel (excluding DNT groups).</div>");
      }
      out.push("</main>",pageFooter(),"</section>");
      supplementalPages.forEach(page=>{
        const pageClass=page.kind==="setbacks"?" setback-page":"";
        out.push(
          "<section class='report-page detail-page",pageClass,"' id='",esc(page.id),"'>",pageHeader(),
            "<main class='page-content'><h1 class='page-title'>",esc(page.title),"</h1><div class='detail-panel'>",page.html||"","</div></main>",pageFooter(),
          "</section>"
        );
      });
      if(showFloodWise){
        const floodIntro=`Flood mapping affects this parcel. Use ${esc(floodAuthority||council||"the relevant authority")}'s current FloodWise Property Report for development and floor-level decisions.`;
        out.push(
          "<section class='report-page flood-page' id='floodwise'>",pageHeader(),
            "<main class='page-content'><h1 class='page-title'>FloodWise Property Report</h1><div class='flood-copy'>",
              "<p>",floodIntro,"</p>",
              "<p>The map snapshots in this Lot Companion report are indicative only.</p>",
              "<a class='flood-link' target='_blank' rel='noopener' href='",esc(floodUrl),"'>Open FloodWise Report</a>",
            "</div></main>",pageFooter(),
          "</section>"
        );
      }
      const appendOverlayShot=shot=>{
        const schemeLink=shot.schemeLink||makePlanningLink(shot.title);
        const denseLegend=/utilit/i.test(shot.title||"")||String(shot.legendHTML||"").length>1800;
        out.push(
          "<section class='report-page overlay-page' id='",shot.id,"'>",pageHeader(),
            "<main class='page-content'><h1 class='page-title'>",esc(shot.title),"</h1><div class='overlay-actions'>",
              schemeLink?`<a class='action-link' target='_blank' rel='noopener' href='${esc(schemeLink)}'>Open planning scheme</a>`:"",
              "<a class='action-link' href='#summary'>Back to Summary</a></div>",
              "<div class='overlay-layout'><div class='overlay-map report-panzoom' tabindex='0' role='region' aria-label='Zoomable ",esc(shot.title)," map'><img class='report-panzoom-image' draggable='false' src='",shot.dataUrl,"' alt='",esc(shot.title)," map'>",scaleHTML(shot),"<div class='panzoom-hint'>Drag to move &middot; Scroll or pinch to zoom</div><div class='pdf-map-hint'>Use the PDF viewer's zoom and hand tool to inspect this map</div><div class='panzoom-controls' aria-label='Map image zoom controls'><button type='button' data-panzoom-action='out' aria-label='Zoom out'>&minus;</button><span class='panzoom-level' aria-live='polite'>100%</span><button type='button' data-panzoom-action='in' aria-label='Zoom in'>+</button><button type='button' class='panzoom-reset' data-panzoom-action='reset'>Reset</button></div></div>",
              "<aside class='legend-panel",denseLegend?" dense-legend":"","'><div class='legend-heading'><strong>Key</strong>",denseLegend?"<span>Scroll for all items</span>":"","</div>",shot.note?"<div class='note'>"+esc(shot.note)+"</div>":"",shot.legendHTML||(shot.note?"":"<span>No mapped features.</span>"),"</aside></div>",
            "</main>",pageFooter(),
          "</section>"
        );
      };
      mappingSections.forEach(section=>{
        out.push(
          "<section class='report-page mapping-section-page' id='",section.id,"'>",
            titlePageBackground,
            "<div class='mapping-section-head'><img src='",logoWhite,"' alt='Lot Companion'><span>",esc(safeAddress),"</span></div>",
            "<div class='mapping-section-title'><h1>",section.title,"</h1><div class='cover-rule'></div></div>",
            "<div></div>",pageFooter(),
          "</section>"
        );
        section.shots.forEach(appendOverlayShot);
      });
      out.push(
        "<section class='report-page disclaimer-page'>",pageHeader(),
          "<main class='page-content'><h1 class='page-title'>Disclaimer</h1><div class='disclaimer-copy'>",
            "<p class='disclaimer-lead'>This report is a high-level snapshot only and must be verified against authoritative sources.</p>",
            "<ul class='disclaimer-list'><li>No legal, planning, building or certification advice is provided.</li><li>Mapping layers may be sourced from third parties and can change without notice.</li><li>Lot Companion does not guarantee the accuracy, completeness or currency of any data shown.</li><li>Obtain independent professional advice and confirm information with the relevant authority before acting.</li><li>To the maximum extent permitted by law, Lot Companion disclaims liability for loss or damage arising from use of this report.</li></ul>",
            "<div class='disclaimer-foot'><strong>Terms of Use &amp; Privacy Policy:</strong> Refer to the Lot Companion Terms &amp; Privacy page for full details.</div>",
          "</div></main>",pageFooter(),
        "</section>"
      );
      out.push(`<script>
        (()=>{
          const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
          document.querySelectorAll(".report-panzoom").forEach(container=>{
            const image=container.querySelector(".report-panzoom-image");
            const level=container.querySelector(".panzoom-level");
            if(!image) return;
            const state={scale:1,x:0,y:0};
            const pointers=new Map();
            let dragStart=null;
            let pinchStart=null;
            const constrain=()=>{
              const minX=container.clientWidth*(1-state.scale);
              const minY=container.clientHeight*(1-state.scale);
              state.x=clamp(state.x,minX,0);
              state.y=clamp(state.y,minY,0);
            };
            const render=()=>{
              constrain();
              image.style.transform="translate3d("+state.x+"px,"+state.y+"px,0) scale("+state.scale+")";
              if(level) level.textContent=Math.round(state.scale*100)+"%";
              container.dataset.zoom=String(state.scale);
            };
            const zoomAt=(nextScale,clientX,clientY)=>{
              const rect=container.getBoundingClientRect();
              const next=clamp(nextScale,1,8);
              const localX=(Number.isFinite(clientX)?clientX:rect.left+rect.width/2)-rect.left;
              const localY=(Number.isFinite(clientY)?clientY:rect.top+rect.height/2)-rect.top;
              const ratio=next/state.scale;
              state.x=localX-(localX-state.x)*ratio;
              state.y=localY-(localY-state.y)*ratio;
              state.scale=next;
              render();
            };
            const reset=()=>{
              state.scale=1;
              state.x=0;
              state.y=0;
              render();
            };
            const beginPinch=()=>{
              if(pointers.size<2){ pinchStart=null; return; }
              const pair=[...pointers.values()].slice(0,2);
              const rect=container.getBoundingClientRect();
              pinchStart={
                distance:Math.max(1,Math.hypot(pair[1].x-pair[0].x,pair[1].y-pair[0].y)),
                centerX:(pair[0].x+pair[1].x)/2-rect.left,
                centerY:(pair[0].y+pair[1].y)/2-rect.top,
                scale:state.scale,
                x:state.x,
                y:state.y
              };
            };
            container.addEventListener("wheel",event=>{
              event.preventDefault();
              zoomAt(state.scale*Math.exp(-event.deltaY*.0015),event.clientX,event.clientY);
            },{passive:false});
            container.addEventListener("pointerdown",event=>{
              if(event.button!==0 || event.target.closest("button,a")) return;
              event.preventDefault();
              container.focus({preventScroll:true});
              try{ container.setPointerCapture(event.pointerId); }catch{}
              pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
              container.classList.add("is-dragging");
              if(pointers.size===1){
                dragStart={clientX:event.clientX,clientY:event.clientY,x:state.x,y:state.y};
              }else{
                beginPinch();
              }
            });
            container.addEventListener("pointermove",event=>{
              if(!pointers.has(event.pointerId)) return;
              event.preventDefault();
              pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
              if(pointers.size>=2 && pinchStart){
                const pair=[...pointers.values()].slice(0,2);
                const rect=container.getBoundingClientRect();
                const distance=Math.max(1,Math.hypot(pair[1].x-pair[0].x,pair[1].y-pair[0].y));
                const centerX=(pair[0].x+pair[1].x)/2-rect.left;
                const centerY=(pair[0].y+pair[1].y)/2-rect.top;
                const next=clamp(pinchStart.scale*(distance/pinchStart.distance),1,8);
                const ratio=next/pinchStart.scale;
                state.scale=next;
                state.x=centerX-(pinchStart.centerX-pinchStart.x)*ratio;
                state.y=centerY-(pinchStart.centerY-pinchStart.y)*ratio;
                render();
              }else if(dragStart){
                state.x=dragStart.x+event.clientX-dragStart.clientX;
                state.y=dragStart.y+event.clientY-dragStart.clientY;
                render();
              }
            });
            const endPointer=event=>{
              pointers.delete(event.pointerId);
              if(pointers.size>=2){
                beginPinch();
              }else if(pointers.size===1){
                pinchStart=null;
                const remaining=[...pointers.values()][0];
                dragStart={clientX:remaining.x,clientY:remaining.y,x:state.x,y:state.y};
              }else{
                dragStart=null;
                pinchStart=null;
                container.classList.remove("is-dragging");
              }
            };
            container.addEventListener("pointerup",endPointer);
            container.addEventListener("pointercancel",endPointer);
            container.addEventListener("dblclick",event=>{
              if(event.target.closest("button,a")) return;
              event.preventDefault();
              zoomAt(state.scale*1.6,event.clientX,event.clientY);
            });
            container.querySelectorAll("[data-panzoom-action]").forEach(button=>{
              button.addEventListener("click",event=>{
                event.stopPropagation();
                const action=button.dataset.panzoomAction;
                if(action==="reset") reset();
                else zoomAt(state.scale*(action==="in"?1.4:1/1.4));
              });
            });
            container.addEventListener("keydown",event=>{
              const step=32;
              if(event.key==="+" || event.key==="="){ event.preventDefault(); zoomAt(state.scale*1.4); }
              else if(event.key==="-"){ event.preventDefault(); zoomAt(state.scale/1.4); }
              else if(event.key==="0"){ event.preventDefault(); reset(); }
              else if(event.key==="ArrowLeft"){ event.preventDefault(); state.x+=step; render(); }
              else if(event.key==="ArrowRight"){ event.preventDefault(); state.x-=step; render(); }
              else if(event.key==="ArrowUp"){ event.preventDefault(); state.y+=step; render(); }
              else if(event.key==="ArrowDown"){ event.preventDefault(); state.y-=step; render(); }
            });
            window.addEventListener("resize",render,{passive:true});
            render();
          });
          const printButton=document.getElementById("printStaticReport");
          if(printButton) printButton.addEventListener("click",()=>window.print());
        })();
      <\/script>`);
      out.push("</body></html>");
      return out.join("");
    }
