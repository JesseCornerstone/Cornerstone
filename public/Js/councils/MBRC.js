// Extracted from MBRC.html. Keep this file as the independent page brain for MBRC.
import {
  $,
  addCorsHosts,
  attrEsc,
  applyReportMapScale,
  applyTransportNoiseCorridorFeatureFilter,
  addTriggeredStateHeritageReportSection,
  backgroundFactor,
  composeLandscapePropertyReport,
  createCouncilBasemapGallery,
  createCouncilMapLegend,
  formatPropertyReportTitle,
  queryQueenslandCadastralData,
  checkToken,
  formatRemaining,
  getReportMapScale,
  getQueryParam,
  htmlEsc,
  installLiveMeasurementTool,
  isLiveMeasurementActive,
  QUEENSLAND_STATE_BUSHFIRE_LAYER_URL,
  ensureQueenslandStateBushfireLayer,
  isQueenslandStateBushfireLayer,
  scheduleQueenslandStateBushfireLayer,
  scheduleQueenslandStateHeritageLayer,
  organizePlanningSchemeLayers,
  isQueenslandFfdiLayer,
  isExactCadastralLotPlan,
  loadPaymentUrl,
  normalizeCadastralLot,
  normalizeCadastralPlan,
  propertySearchTokens,
  raf,
  REPORT_MAP_SCALE,
  reportMapScaleText,
  resolvePropertyReportAddress,
  setPaymentLink,
  setReportFrameHTML,
  setReportViewerVisible,
  setText,
  setTimerVisible,
  showLoading,
  showPropertyInfoPopup,
  showUtilityInfoPopup,
  collectLocalTransportNoiseCorridorDisplayNodes,
  collectStateTransportNoiseCorridorDisplayNodes,
  prepareMandatoryOverlayReportSection,
  queryStrictOverlayFeatureHits,
  selectDominantPolygonLegendFeatures,
  scorePropertyAddressMatch,
  sleep,
  slug,
  prepareNativeParcelReferences,
  wireSearchResultSelection,
  withSatelliteBasemap
} from "../council-hub.js?v=20261113-live-measurement";
    import Portal from "https://js.arcgis.com/4.34/@arcgis/core/portal/Portal.js";
    import WebMap from "https://js.arcgis.com/4.34/@arcgis/core/WebMap.js";
    import MapView from "https://js.arcgis.com/4.34/@arcgis/core/views/MapView.js";
    import Graphic from "https://js.arcgis.com/4.34/@arcgis/core/Graphic.js";
    import GraphicsLayer from "https://js.arcgis.com/4.34/@arcgis/core/layers/GraphicsLayer.js";
    import GroupLayer from "https://js.arcgis.com/4.34/@arcgis/core/layers/GroupLayer.js";
    import FeatureLayer from "https://js.arcgis.com/4.34/@arcgis/core/layers/FeatureLayer.js";
    import Search from "https://js.arcgis.com/4.34/@arcgis/core/widgets/Search.js";
    import Expand from "https://js.arcgis.com/4.34/@arcgis/core/widgets/Expand.js";
    import ScaleBar from "https://js.arcgis.com/4.34/@arcgis/core/widgets/ScaleBar.js";
    import Home from "https://js.arcgis.com/4.34/@arcgis/core/widgets/Home.js";
    import LayerList from "https://js.arcgis.com/4.34/@arcgis/core/widgets/LayerList.js";
    import Legend from "https://js.arcgis.com/4.34/@arcgis/core/widgets/Legend.js";
    import Basemap from "https://js.arcgis.com/4.34/@arcgis/core/Basemap.js";
    import BasemapGallery from "https://js.arcgis.com/4.34/@arcgis/core/widgets/BasemapGallery.js";
    import Fullscreen from "https://js.arcgis.com/4.34/@arcgis/core/widgets/Fullscreen.js";
    import MediaLayer from "https://js.arcgis.com/4.34/@arcgis/core/layers/MediaLayer.js";
    import ImageElement from "https://js.arcgis.com/4.34/@arcgis/core/layers/support/ImageElement.js";
    import * as reactiveUtils from "https://js.arcgis.com/4.34/@arcgis/core/core/reactiveUtils.js";
    import * as geometryEngine from "https://js.arcgis.com/4.34/@arcgis/core/geometry/geometryEngine.js";
    import * as symbolUtils from "https://js.arcgis.com/4.34/@arcgis/core/symbols/support/symbolUtils.js";
    import * as locator from "https://js.arcgis.com/4.34/@arcgis/core/rest/locator.js";
    import esriConfig from "https://js.arcgis.com/4.34/@arcgis/core/config.js";
    scheduleQueenslandStateBushfireLayer(()=> (typeof view!=="undefined" && view?.map) || (typeof webmap!=="undefined" ? webmap : null),FeatureLayer);
    scheduleQueenslandStateHeritageLayer(()=> (typeof view!=="undefined" && view?.map) || (typeof webmap!=="undefined" ? webmap : null),FeatureLayer);

    /* ---------------- Tunables ---------------- */
    const TOUCH_BUFFER_M = 6;
    const SWATCH_PX = 16;
    const GEOCODER_URL = "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer";
    const resolveUniformReportAddress = (geometry, parcelFeature, hintAddress, hintPoint) =>
      resolvePropertyReportAddress({
        geometry,
        parcelFeature,
        hintAddress,
        hintPoint,
        scanAddressLayers: typeof scanAddressLayers === "function" ? scanAddressLayers : null,
        reverseGeocode: point => point
          ? locator.locationToAddress(GEOCODER_URL, { location: point })
          : null
      });

    /* Updated to your Moreton Bay map’s center/scale */
    const GOLD_COAST_CENTER=[152.99920476178747,-27.204298647940345];
    const GOLD_COAST_SCALE=9027.977411;
    const M2="m²";
    const LOTPLAN_FALLBACK_URLS = [
      "https://spatial-gis.information.qld.gov.au/arcgis/rest/services/PlanningCadastre/QSCF_LandParcelPropertyFramework/MapServer/120",
      "https://services2.arcgis.com/dEKgZETqwmDAh1rP/arcgis/rest/services/property_boundaries_parcel/FeatureServer/0",
      "https://spatial-gis.information.qld.gov.au/arcgis/rest/services/PlanningCadastre/QSCF_LandParcelPropertyFramework/MapServer/0"
    ];

    const HOUSES_OUT = 3;
    const HOUSE_LOT_METERS = 25;
    const SCREEN_BUFFER_METERS = HOUSES_OUT * HOUSE_LOT_METERS;
    const SHOT_SIZE = { width: 1920, height: 1350 };

    /* ---- CORS allow-list for address queries ---- */
    const CORS_HOSTS = [
      "www.arcgis.com",
      "services.arcgis.com",
      "services-ap1.arcgis.com",
      "services2.arcgis.com",
      "tiles.arcgis.com",
      "tiles-ap1.arcgis.com",
      "utility.arcgis.com",
      "gisservices.information.qld.gov.au",
      "gis.brisbane.qld.gov.au",
      "maps.moretonbay.qld.gov.au",
      "maps.goldcoast.qld.gov.au"
    ];
    addCorsHosts(esriConfig, CORS_HOSTS);

    /* ---------------- Small helpers ---------------- */
    const waitViewIdle=async(extra=240)=>{try{await reactiveUtils.whenOnce(()=>!view.updating);}catch{} await raf(); await sleep(extra);};

    /* ---------------- Access gate ---------------- */
    const accessState = {
      key: null,
      expiresAt: null,
      active: false,
      accessType: null,
      paymentUrl: null,
      countdownTimer: null
    };

    const PAYMENT_FALLBACK_URL = "https://buy.stripe.com/14A6oH5Ma2cpchRaEx7ss0B";



    const setGateVisible = on=>{
      const gate = $("accessGate");
      if(!gate) return;
      gate.classList.toggle("active", !!on);
      gate.setAttribute("aria-hidden", on ? "false" : "true");
    };

    const setGateMessage = (title, msg)=>{
      setText("accessGateTitle", title);
      setText("accessGateMsg", msg);
    };





    const startCountdown = expiresAt=>{
      const expiry = new Date(expiresAt);
      const tick = ()=>{
        const ms = expiry - new Date();
        if(ms <= 0){
          stopCountdown();
          handleExpiry();
          return;
        }
        const el = $("accessCountdown");
        if(el) el.textContent = formatRemaining(ms);
      };
      tick();
      accessState.countdownTimer = setInterval(tick, 1000);
      setTimerVisible(true);
    };

    const stopCountdown = ()=>{
      if(accessState.countdownTimer){
        clearInterval(accessState.countdownTimer);
        accessState.countdownTimer = null;
      }
    };

    const handleExpiry = ()=>{
      accessState.active = false;
      setGateMessage("Session expired", "Your 24-hour access window has ended. Please purchase again to continue.");
      setGateVisible(true);
      setTimerVisible(false);
    };

    const initAccessGate = async()=>{
      if(window.__LOT_WISE_PAYWALL_ENABLED__ === false){
        accessState.active = true;
        accessState.accessType = "demo";
        accessState.expiresAt = null;
        setGateVisible(false);
        return;
      }
      if(window.__LOT_WISE_FILE_MODE__){
        accessState.active = false;
        accessState.expiresAt = null;
        setPaymentLink(PAYMENT_FALLBACK_URL);
        setGateMessage("Payment required", "A valid purchase is required to use this map.");
        setGateVisible(true);
        return;
      }
      accessState.key = getQueryParam("key");
      const sessionId = getQueryParam("session_id");
      accessState.paymentUrl = await loadPaymentUrl();
      setPaymentLink(accessState.paymentUrl || PAYMENT_FALLBACK_URL);

      const homeBtn = $("accessGateHome");
      if(homeBtn){
        homeBtn.addEventListener("click", ()=>{ window.location.href = "Index.html"; });
      }

      if(!accessState.key && sessionId){
        const returnPath = "MBRC.html";
        window.location.href = `/api/stripe/success?session_id=${encodeURIComponent(sessionId)}&return=${encodeURIComponent(returnPath)}`;
        return;
      }

      const result = await checkToken(accessState.key);
      if(!result.ok){
        setGateMessage(
          accessState.key ? "Access denied" : "Payment required",
          accessState.key
            ? (result.error || "This access link is invalid or expired.")
            : "A valid purchase is required to use this map."
        );
        setGateVisible(true);
        setTimerVisible(false);
        return;
      }

      accessState.active = true;
      accessState.accessType = result.accessType || "paid";
      accessState.expiresAt = result.expiresAt;
      setGateVisible(false);
      if(accessState.accessType === "internal") setTimerVisible(false);
      else startCountdown(result.expiresAt);
    };

    const isAccessActive = ()=>{
      if(window.__LOT_WISE_PAYWALL_ENABLED__ === false) return true;
      if(window.__LOT_WISE_FILE_MODE__) return false;
      if(accessState.active && accessState.accessType === "internal") return true;
      if(!accessState.active || !accessState.expiresAt) return false;
      return new Date(accessState.expiresAt) > new Date();
    };

    const finalizeTokenAndLock = async()=>{
      if(window.__LOT_WISE_PAYWALL_ENABLED__ === false) return;
      if(window.__LOT_WISE_FILE_MODE__) return;
      if(accessState.accessType === "internal") return;
      if(!accessState.key){
        setGateMessage("Payment required", "A valid purchase is required to use this map.");
        setGateVisible(true);
        setTimerVisible(false);
        return;
      }
      try{
        await fetch(`/api/finalise-token?key=${encodeURIComponent(accessState.key)}`, { method: "POST" });
      }catch{}
      stopCountdown();
      accessState.active = false;
      setGateMessage("Payment required", "Access used. Please purchase again to continue.");
      setGateVisible(true);
      setTimerVisible(false);
    };

    initAccessGate();
    const PDF_WORKER_SRC="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    let pdfLibPromise=null;
    const ensurePdfjs=async()=>{
      if(window.pdfjsLib) return window.pdfjsLib;
      if(!pdfLibPromise){
        pdfLibPromise = new Promise((resolve,reject)=>{
          const script=document.createElement("script");
          script.src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
          script.crossOrigin="anonymous";
          script.referrerPolicy="no-referrer";
          script.onload=()=>{
            if(window.pdfjsLib){
              try{
                window.pdfjsLib.GlobalWorkerOptions.workerSrc=PDF_WORKER_SRC;
              }catch(e){
                console.warn("pdfjs worker init failed",e);
              }
              resolve(window.pdfjsLib);
            }else{
              reject(new Error("pdf.js did not load"));
            }
          };
          script.onerror=()=>reject(new Error("Failed to load pdf.js"));
          document.head.appendChild(script);
        });
      }
      return pdfLibPromise;
    };

    async function extractPdfText(file){
      if(!file) throw new Error("No file selected");
      await ensurePdfjs();
      if(!window.pdfjsLib) throw new Error("PDF parser not available");
      const buffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({data:buffer}).promise;
      let text="";
      for(let i=1;i<=pdf.numPages;i++){
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const strings = content.items.map(item=>item.str||"").filter(Boolean);
        text += strings.join(" ") + "\n";
      }
      return text;
    }

    function parseSubdivisionsFromText(text){
      if(!text) return [];
      const lines = text.split(/\r?\n/).map(t=>t.trim()).filter(Boolean);
      const subdivisions=[];
      const planRegex=/\b((?:SP|RP|CP|BUP|SL|DP|SPRP)\s*-?\s*\d+)\b/i;
      const planLooseRegex=/((?:SP|RP|CP|BUP|SL|DP|SPRP)\s*-?\s*\d+)/i;
      const lotRegex=/\b(?:lot|lot\s*no\.?)\s*[:#-]?\s*([0-9A-Za-z-]+)\b/i;
      const comboRegex=/(\d+[A-Za-z-]?)(?:\s*(?:\/|on)\s*|\s*)((?:SP|RP|CP|BUP|SL|DP|SPRP)\s*-?\s*\d+)/i;
      const areaRegex=/(\d{1,3}(?:,\d{3})*(?:\.\d+)?)\s*(?:m2|m\u00b2|sqm|square metres?)/i;

      const addUnique=(lot,plan,areaSqm,raw)=>{
        const key=`${lot||""}_${plan||""}`;
        if(!subdivisions.some(sub=>`${sub.lot}_${sub.plan}`===key)){
          subdivisions.push({lot:lot||null,plan:plan||null,areaSqm:areaSqm??null,raw});
        }
      };
      const traceState={
        active:false,
        points:[],
        handle:null,
        preview:null
      };
      const addTraceMarker = (pt)=>{
        try{
          podMarkerLayer.add(new Graphic({
            geometry: pt,
            symbol:{type:"simple-marker", style:"cross", color:[0,200,0,1], size:12, outline:{color:"#fff", width:1}}
          }));
        }catch{}
      };

      // Global scans to catch obvious "Lot X on PLAN" or "X / PLAN" mentions
      [...text.matchAll(/\bLot\s+(\d+[A-Za-z-]?)\s+on\s+((?:SP|RP|CP|BUP|SL|DP|SPRP)\s*-?\s*\d+)\b/ig)]
        .forEach(m=> addUnique(m[1].toUpperCase(), m[2].replace(/[\s-]+/g,"").toUpperCase(), null, m[0]));
      [...text.matchAll(/\b(\d+[A-Za-z-]?)\s*(?:\/|on)?\s*((?:SP|RP|CP|BUP|SL|DP|SPRP)\s*-?\s*\d+)\b/ig)]
        .forEach(m=> addUnique(m[1].toUpperCase(), m[2].replace(/[\s-]+/g,"").toUpperCase(), null, m[0]));

      let current=null;
      const pushCurrent=()=>{
        if(!current) return;
        if(!current.lot && !current.plan) return;
        if(typeof current.areaSqm!=="number"||!Number.isFinite(current.areaSqm)){
          current.areaSqm=null;
        }
        addUnique(current.lot, current.plan, current.areaSqm, current.raw);
      };

      for(const line of lines){
        const normalized=line.replace(/\s+/g," ");
        const lotMatch=normalized.match(lotRegex);
        let planMatch=normalized.match(planRegex);
        if(!planMatch) planMatch=normalized.match(planLooseRegex);
        const comboMatch=normalized.match(comboRegex);
        const areaMatch=normalized.match(areaRegex);

        let candidateLot=null;
        let candidatePlan=null;
        if(comboMatch){
          candidateLot=comboMatch[1].toUpperCase();
          candidatePlan=comboMatch[2].replace(/[\s-]+/g,"").toUpperCase();
        }
        if(lotMatch){
          candidateLot=lotMatch[1].toUpperCase();
        }
        if(planMatch){
          candidatePlan=planMatch[1].replace(/[\s-]+/g,"").toUpperCase();
          if(!candidateLot && typeof planMatch.index==="number"){
            const prefix=normalized.slice(0, planMatch.index).trim();
            const inline=prefix.match(/(\d+[A-Za-z-]?)/);
            if(inline){
              candidateLot=inline[1].toUpperCase();
            }
          }
        }

        const shouldStartNew=!current||
          (candidateLot&&current.lot&&candidateLot!==current.lot)||
          (candidatePlan&&current.plan&&candidatePlan!==current.plan);

        if(shouldStartNew){
          pushCurrent();
          current={lot:null,plan:null,areaSqm:null,raw:normalized};
        }else if(current){
          current.raw=normalized;
        }else{
          current={lot:null,plan:null,areaSqm:null,raw:normalized};
        }

        if(candidateLot){
          current.lot=candidateLot;
        }
        if(candidatePlan){
          current.plan=candidatePlan;
        }
        if(areaMatch){
          const parsed=Number(areaMatch[1].replace(/,/g,""));
          if(!Number.isNaN(parsed)){
            current.areaSqm=parsed;
          }
        }
      }
      pushCurrent();
      return subdivisions;
    }

    function framedExtent(geom){
      try{
        const b=geometryEngine.buffer(geom,SCREEN_BUFFER_METERS,"meters");
        return (b&&b.extent)?b.extent:(geom&&geom.extent);
      }catch{return geom && geom.extent;}
    }
    async function withViewOnGeom(geom,fn){
      const vp=view.viewpoint?.clone?.();
      try{
        const target=geom?.extent ? framedExtent(geom) : geom;
        await applyReportMapScale(view,geom,waitViewIdle,target);
        return await fn();
      } finally {
        if(vp){ try{ await view.goTo(vp,{animate:false}); await waitViewIdle(160);}catch{} }
      }
    }
    const centroidOf = (g)=>{
      try{
        if (g?.centroid) return g.centroid;
        if (g?.extent?.center) return g.extent.center;
      }catch{}
      return null;
    };
    const projectToViewSR = (geom)=>{
      try{
        if(!geom || !view?.spatialReference) return geom;
        if(!geom.spatialReference){
          geom.spatialReference = { wkid: 102100 };
        }
        const gSR = geom.spatialReference?.wkid || geom.spatialReference?.latestWkid;
        const vSR = view.spatialReference?.wkid || view.spatialReference?.latestWkid;
        if(gSR && vSR && gSR === vSR) return geom;
        const proj = geometryEngine.project(geom, view.spatialReference);
        return proj || geom;
      }catch{ return geom; }
    };
    function normalizeToWebMercator(geom){
      try{
        if(!geom) return geom;
        const sr = geom.spatialReference?.wkid || geom.spatialReference?.latestWkid;
        if(sr===102100 || sr===3857) return geom;
        const sample = geom.type==="point" ? geom :
          geom.type==="polyline" ? (geom.paths?.[0]?.[0]) :
          geom.type==="polygon" ? (geom.rings?.[0]?.[0]) : null;
        if(sample){
          const x = sample.x ?? sample[0], y = sample.y ?? sample[1];
          if(Math.abs(x)>180 || Math.abs(y)>90){
            geom.spatialReference = { wkid:102100 };
            return geom;
          }
        }
        const projected = geometryEngine.project(geom, {wkid:102100});
        return projected || geom;
      }catch{ return geom; }
    }

    /* ---------------- Map & rules ---------------- */
    const portal=new Portal({url:"https://www.arcgis.com",authMode:"anonymous"});

    // Use your Moreton Bay WebMap item (from the embeddable snippet)
    let webmap=new WebMap({portalItem:{id:"d0b673c9a75d4659a05d627587489272",portal}});

    const MBRC_DEV_APPS_URL = "https://services-ap1.arcgis.com/152ojN3Ts9H3cdtl/ArcGIS/rest/services/MyStreet/FeatureServer/0";
    const MBRC_ADDRESS_URL = "https://services-ap1.arcgis.com/152ojN3Ts9H3cdtl/arcgis/rest/services/MBRC_Property_Boundaries/FeatureServer/0";
    const MBRC_ADDRESS_LABELING_INFO = [{
      where:"HOUSE_NO IS NOT NULL AND HOUSE_NO <> ''",
      labelExpressionInfo:{expression:"$feature.HOUSE_NO"},
      labelPlacement:"always-horizontal",
      minScale:10000,
      maxScale:0,
      deconflictionStrategy:"static",
      symbol:{
        type:"text",
        color:[35,35,35,1],
        haloColor:[255,255,255,0.96],
        haloSize:1.4,
        font:{family:"Arial",size:9,weight:"bold"}
      }
    }];
    const mbrcAddressLayer = new FeatureLayer({
      url:MBRC_ADDRESS_URL,
      outFields:["*"],
      visible:true,
      listMode:"hide",
      labelsVisible:true,
      labelingInfo:MBRC_ADDRESS_LABELING_INFO
    });

    const selLayer=new GraphicsLayer({listMode:"hide"}); webmap.add(selLayer);
    const MBRC_BUSHFIRE_LAYER_URL="https://services-ap1.arcgis.com/152ojN3Ts9H3cdtl/ArcGIS/rest/services/MBRC_PlanningScheme_OM_BushfireHazard/FeatureServer/0";
    const sppBushfireLayer=new FeatureLayer({
      id:"mbrc_bushfire_state",
      url:QUEENSLAND_STATE_BUSHFIRE_LAYER_URL,
      title:"Bushfire - Queensland State Mapping (QFD)",
      listMode:"show",
      visible:false,
      opacity:0.62,
      minScale:0,
      maxScale:0,
      outFields:["fid","class"],
      popupEnabled:false
    });
    webmap.add(sppBushfireLayer); try{ sppBushfireLayer.when(()=>console.info("State bushfire layer loaded"),err=>console.warn("State bushfire layer failed",err)); }catch{}
    let mbrcBushfireLayer=new FeatureLayer({
      id:"mbrc_bushfire_local",
      url:MBRC_BUSHFIRE_LAYER_URL,
      title:"Bushfire - Moreton Bay Local Planning Scheme",
      listMode:"show",
      visible:false,
      opacity:0.62,
      minScale:0,
      maxScale:0,
      outFields:["OBJECTID","OVL2_DESC","OVL2_CAT"],
      popupEnabled:false
    });
    const propertyBoundaryShotLayer=new GraphicsLayer({listMode:"hide"});
    const PROPERTY_BOUNDARY_SHOT_LIMIT=220;
    const propertyBoundaryShotCache=new Map();
    let propertyBoundaryFallbackLayers=null;
    let screenshotSelLayerVisible=null;
    function ensurePropertyBoundaryShotLayer(){
      try{
        const map=view && view.map;
        if(!map || !map.layers) return;
        var has=false;
        try{ has=typeof map.layers.includes==="function" ? map.layers.includes(propertyBoundaryShotLayer) : false; }catch(e){}
        if(!has){
          try{ has=typeof map.layers.some==="function" ? map.layers.some(function(layer){ return layer===propertyBoundaryShotLayer; }) : false; }catch(e){}
        }
        if(!has) map.add(propertyBoundaryShotLayer);
        try{ map.reorder(propertyBoundaryShotLayer,map.layers.length-1); }catch(e){}
      }catch(e){}
    }
    function propertyBoundaryShotSymbol(geom,halo,selected){
      var lineColor=selected ? [32,84,212,1] : [96,104,112,0.72];
      var lineWidth=selected ? (halo?5:2.25) : (halo?2.6:1.05);
      if(geom && geom.type==="polyline") return {type:"simple-line",color:halo?[255,255,255,0.78]:lineColor,width:lineWidth};
      if(geom && geom.type==="point") return {type:"simple-marker",style:"circle",size:selected?(halo?12:8):(halo?8:5),color:halo?[255,255,255,0.15]:(selected?[32,84,212,0.08]:[96,104,112,0.08]),outline:{color:halo?[255,255,255,0.78]:lineColor,width:selected?(halo?3:1.5):(halo?2:1)}};
      return {type:"simple-fill",color:[0,0,0,0],outline:{color:halo?[255,255,255,0.78]:lineColor,width:lineWidth}};
    }
    function addScreenshotPropertyBoundary(geom,selected){
      if(!geom) return;
      try{
        propertyBoundaryShotLayer.add(new Graphic({geometry:geom,symbol:propertyBoundaryShotSymbol(geom,false,!!selected)}));
      }catch(e){}
    }
    function getScreenshotBoundaryQueryGeometry(seedGeom){
      try{ if(view && view.extent) return view.extent; }catch(e){}
      try{
        var bufferMeters=(typeof SCREEN_BUFFER_METERS!=="undefined" && SCREEN_BUFFER_METERS) ? SCREEN_BUFFER_METERS : 75;
        var b=geometryEngine.buffer(seedGeom,bufferMeters,"meters");
        return (b && b.extent) ? b.extent : ((seedGeom && seedGeom.extent) || seedGeom);
      }catch(e){}
      return (seedGeom && seedGeom.extent) || seedGeom;
    }
    function screenshotBoundaryCacheKey(queryGeom){
      try{
        var e=queryGeom && (queryGeom.extent || queryGeom);
        if(e && typeof e.xmin==="number"){
          return [Math.round(e.xmin),Math.round(e.ymin),Math.round(e.xmax),Math.round(e.ymax),view && view.spatialReference && view.spatialReference.wkid].join(":");
        }
      }catch(e){}
      return "";
    }
    function screenshotBoundaryFallbackUrls(){
      var urls=[];
      try{
        if(typeof LOTPLAN_FALLBACK_URLS!=="undefined" && Array.isArray(LOTPLAN_FALLBACK_URLS)){
          for(var i=0;i<LOTPLAN_FALLBACK_URLS.length;i++) urls.push(LOTPLAN_FALLBACK_URLS[i]);
        }
      }catch(e){}
      urls.push(
        "https://spatial-gis.information.qld.gov.au/arcgis/rest/services/PlanningCadastre/QSCF_LandParcelPropertyFramework/MapServer/120",
        "https://services2.arcgis.com/dEKgZETqwmDAh1rP/arcgis/rest/services/property_boundaries_parcel/FeatureServer/0",
        "https://services2.arcgis.com/dEKgZETqwmDAh1rP/arcgis/rest/services/property_boundaries_holding/FeatureServer/0",
        "https://spatial-gis.information.qld.gov.au/arcgis/rest/services/Property/PropertyBoundaries/MapServer/0"
      );
      var seen={};
      return urls.filter(function(url){
        url=String(url||"");
        if(!url || seen[url]) return false;
        seen[url]=true;
        return /MapServer\/(?:4|120)|property_boundaries_(?:parcel|holding)|PropertyBoundaries\/MapServer\/0/i.test(url);
      });
    }
    async function getScreenshotPropertyBoundaryLayers(){
      var out=[], seen={};
      function add(layer){
        if(!layer || typeof layer.queryFeatures!=="function") return;
        var key=String(layer.url||"")+"|"+String(layer.id||"")+"|"+String(layer.title||"");
        if(seen[key]) return;
        seen[key]=true;
        out.push(layer);
      }
      try{
        if(typeof flattenFeatureNodes==="function"){
          var nodes=flattenFeatureNodes();
          for(var i=0;i<nodes.length;i++){
            var n=nodes[i];
            try{
              if(typeof n.load==="function") await n.load();
              if(n.geometryType && String(n.geometryType).toLowerCase()!=="polygon") continue;
              var parcelish=false;
              try{ parcelish=!!isPropertyBoundaryLayer(n); }catch(e){}
              if(!parcelish && typeof looksLikeParcelLayer==="function"){ try{ parcelish=!!looksLikeParcelLayer(n); }catch(e){} }
              if(!parcelish && typeof hasParcelFields==="function"){ try{ parcelish=!!hasParcelFields(n); }catch(e){} }
              if(parcelish) add(n);
            }catch(e){}
          }
        }
      }catch(e){}
      try{
        if(typeof getParcelLayers==="function"){
          var parcelLayers=await getParcelLayers();
          for(var j=0;j<parcelLayers.length;j++){
            var p=parcelLayers[j];
            try{ if(typeof p.load==="function") await p.load(); }catch(e){}
            if(!p.geometryType || String(p.geometryType).toLowerCase()==="polygon") add(p);
          }
        }
      }catch(e){}
      try{
        if(typeof FeatureLayer==="function"){
          if(!propertyBoundaryFallbackLayers){
            propertyBoundaryFallbackLayers=screenshotBoundaryFallbackUrls().map(function(url){ return new FeatureLayer({url:url,listMode:"hide"}); });
          }
          for(var k=0;k<propertyBoundaryFallbackLayers.length;k++){
            var fl=propertyBoundaryFallbackLayers[k];
            try{
              if(typeof fl.load==="function") await fl.load();
              if(!fl.geometryType || String(fl.geometryType).toLowerCase()==="polygon") add(fl);
            }catch(e){}
          }
        }
      }catch(e){}
      return out;
    }
    async function collectScreenshotPropertyBoundaryGeometries(seedGeom){
      var queryGeom=getScreenshotBoundaryQueryGeometry(seedGeom);
      if(!queryGeom) return [];
      var cacheKey=screenshotBoundaryCacheKey(queryGeom);
      if(cacheKey && propertyBoundaryShotCache.has(cacheKey)) return propertyBoundaryShotCache.get(cacheKey);
      var layers=await getScreenshotPropertyBoundaryLayers();
      var geoms=[], seen={};
      function geomKey(g){
        try{
          var e=g.extent || (g.geometry && g.geometry.extent);
          if(e) return [Math.round(e.xmin*10),Math.round(e.ymin*10),Math.round(e.xmax*10),Math.round(e.ymax*10)].join(":");
        }catch(e){}
        try{ return JSON.stringify(g).slice(0,160); }catch(e){}
        return String(Math.random());
      }
      for(var i=0;i<layers.length && geoms.length<PROPERTY_BOUNDARY_SHOT_LIMIT;i++){
        var layer=layers[i];
        try{
          var res=await layer.queryFeatures({
            geometry:queryGeom,
            spatialRelationship:"intersects",
            returnGeometry:true,
            outSpatialReference:(view && view.spatialReference) ? view.spatialReference : undefined,
            outFields:["*"],
            maxRecordCountFactor:4,
            num:PROPERTY_BOUNDARY_SHOT_LIMIT
          });
          var feats=(res && res.features) || [];
          for(var j=0;j<feats.length && geoms.length<PROPERTY_BOUNDARY_SHOT_LIMIT;j++){
            var g=feats[j] && feats[j].geometry;
            if(!g || (g.type && g.type!=="polygon" && g.type!=="polyline")) continue;
            var key=geomKey(g);
            if(seen[key]) continue;
            seen[key]=true;
            geoms.push(g);
          }
          if(geoms.length) break;
        }catch(e){}
      }
      if(cacheKey){
        propertyBoundaryShotCache.set(cacheKey,geoms);
        try{ if(propertyBoundaryShotCache.size>12) propertyBoundaryShotCache.delete(propertyBoundaryShotCache.keys().next().value); }catch(e){}
      }
      return geoms;
    }
    async function setScreenshotPropertyBoundary(geom,opts){
      opts = opts || {};
      try{
        ensurePropertyBoundaryShotLayer();
        propertyBoundaryShotLayer.removeAll();
        if(opts.keepLabels===false) suppressPropertyBoundaryLabels(view.map);
        if(screenshotSelLayerVisible===null){ try{ screenshotSelLayerVisible=!!selLayer.visible; }catch(e){ screenshotSelLayerVisible=false; } }
        try{ selLayer.visible=false; }catch(e){}
        if(!geom) return;
        propertyBoundaryShotLayer.visible=true;
        addScreenshotPropertyBoundary(geom,true);
      }catch(e){}
    }
    function clearScreenshotPropertyBoundary(){
      try{ propertyBoundaryShotLayer.removeAll(); propertyBoundaryShotLayer.visible=false; }catch(e){}
      if(screenshotSelLayerVisible!==null){
        try{ selLayer.visible=screenshotSelLayerVisible; }catch(e){}
        screenshotSelLayerVisible=null;
      }
    }
    function suppressPropertyBoundaryLabels(root){
      try{
        walkAny(root,function(node){
          if(!isPropertyBoundaryLayer(node)) return;
          if("labelsVisible" in node){ try{ node.labelsVisible=false; }catch(e){} }
        });
      }catch(e){}
    }


    const view=new MapView({
      container:"viewDiv",
      map:webmap,
      center:GOLD_COAST_CENTER,
      zoom:17,
      popupEnabled:false,
      constraints:{snapToZoom:false}
    });
    const inText=(t,p="")=>String(t||"")+" "+String(p||"");
    const isDNT=(title,id="",tags=[])=>{const t=String(title||""); const i=String(id||""); const tag=(tags||[]).join("|"); return /do[\s-]*not[\s-]*touch/i.test(t)||/do[\s-]*not[\s-]*touch/i.test(i)||/do[\s-]*not[\s-]*touch/i.test(tag);};
    const isHiddenSystemLayer=(title,id="")=>{
      const t=String(title||"").toLowerCase();
      const i=String(id||"").toLowerCase();
      if(i==="mbrc_dev_apps" || i==="mbrc_addresses_live") return true;
      if(t==="development applications" || /\baddresses?\b/.test(t)) return true;
      return false;
    };
    const isMBRCAddressLayer=(node)=>{
      const t=String(node?.title||"").toLowerCase();
      const i=String(node?.id||"").toLowerCase();
      const u=String(node?.url||"").replace(/\/+$/g,"").toLowerCase();
      return i==="mbrc_addresses_live"
        || u===MBRC_ADDRESS_URL.toLowerCase()
        || t==="mbrc property boundaries";
    };
    const isDuplicateQSpatialAddressLabelLayer=(node)=>{
      if(!node) return false;
      const title=String(node.title||node.name||node.sourceJSON?.name||"");
      const id=String(node.id??"");
      const url=String(node.url||node.parent?.url||"");
      const path=String(nodePath(node)||"");
      const hay=`${title} ${id} ${url} ${path}`;
      const qSpatialParcelSource=/qspatial\s+land\s+parcel|landparcelpropertyframework/i.test(hay);
      const addressLeaf=/\baddresses?\b/i.test(title) || id==="0";
      return qSpatialParcelSource && addressLeaf;
    };
    const suppressDuplicateQSpatialAddressLabel=(node)=>{
      if(!isDuplicateQSpatialAddressLabelLayer(node)) return false;
      if("visible" in node){ try{node.visible=false;}catch{} }
      if("labelsVisible" in node){ try{node.labelsVisible=false;}catch{} }
      if("listMode" in node){ try{node.listMode="hide";}catch{} }
      return true;
    };
    const isQSpatialParcelServiceLayer=(node)=>{
      const url=String(node?.url||"").replace(/\/+$/g,"");
      return /\/PlanningCadastre\/LandParcelPropertyFramework\/MapServer$/i.test(url);
    };
    const suppressLoadedQSpatialAddressLayer=async(root)=>{
      const services=[];
      walkAny(root,node=>{
        if(isQSpatialParcelServiceLayer(node) && typeof node?.load==="function") services.push(node);
      });
      await Promise.all(services.map(async service=>{
        try{
          await service.load();
          const address=service.findSublayerById?.(0)
            || service.sublayers?.find?.(layer=>Number(layer?.id)===0)
            || service.allSublayers?.find?.(layer=>Number(layer?.id)===0);
          if(address) suppressDuplicateQSpatialAddressLabel(address);
        }catch(error){
          console.warn("QSpatial address-label suppression failed",error);
        }
      }));
    };
    const keepMBRCAddressLayerHidden=(node)=>{
      if(!node || !isMBRCAddressLayer(node)) return false;
      if("visible" in node){ try{node.visible=true;}catch{} }
      if("listMode" in node){ try{node.listMode="hide";}catch{} }
      if("labelsVisible" in node){ try{node.labelsVisible=true;}catch{} }
      if("labelingInfo" in node){ try{node.labelingInfo=MBRC_ADDRESS_LABELING_INFO;}catch{} }
      return true;
    };
    const isMBRCDevelopmentApplicationLayer=(node)=>{
      const title=String(node?.title||"").trim().toLowerCase();
      const id=String(node?.id||"").trim().toLowerCase();
      const url=String(node?.url||"").replace(/\/+$/g,"").toLowerCase();
      return id==="mbrc_dev_apps"
        || url===MBRC_DEV_APPS_URL.toLowerCase()
        || /^development applications?$/.test(title);
    };
    const keepMBRCDevelopmentApplicationLayerHidden=(node)=>{
      if(!node || !isMBRCDevelopmentApplicationLayer(node)) return false;
      if("visible" in node){ try{node.visible=false;}catch{} }
      if("listMode" in node){ try{node.listMode="hide";}catch{} }
      return true;
    };
    const isWetland=(t,p="")=>/\b(wetland|wetlands|mangrove|saltmarsh|tidal|estuar(y|ies))\b/i.test(inText(t,p));
    const isUtility=(title,id="",tags=[],path="")=>{
      const hay = inText(title,id)+" "+(tags||[]).join(" ");
      if(isWetland(title,path)) return false;
      if(/waterway|watercourse/i.test(inText(title,path))) return false;
      return /\b(utilit(y|ies)|power|electric|telecom|gas|sewer|storm[-\s]?water|reticulation|service)\b/i.test(hay)
        || /\bwater\s*(main|mains|supply|network|pipe|retic)\b/i.test(hay);
    };
    const isWaterOrSewer=(path)=>{ const hay=String(path||""); if(/wetland|waterway|watercourse/i.test(hay)) return false; return /\b(sewer|wastewater|sewerage|storm\s*water|stormwater|water\s*(main|mains|supply|network|pipe|retic)|hydrant)\b/i.test(hay); };
    const isAcid=(t,p="")=>/\bacid\b/i.test(inText(t,p));
    const isTransport=(t,p="")=>{
      if(isNoise(t,p)) return false;
      return /\b(transport|road|rail|corridor|traffic|cycle|bikeway|pedestrian|carpark|parking|transit|bus|ferry)\b/i.test(inText(t,p));
    };
    const isAir=(t,p="")=>/\b(air\s*quality|air-quality|air|pollution)\b/i.test(inText(t,p));
    const isNoise=(t,p="")=>/\b(noise|acoustic|transport.*noise.*corridor|tnc)\b/i.test(inText(t,p));
    const isZoning=(t,p="")=>/\b(zoning|zone|zones)\b/i.test(inText(t,p));
    const isPrecinct=(t,p="")=>/\bprecincts?\b/i.test(inText(t,p));
    const isMbrcNeighbourhoodReportLayer=node=>{
      const title=node?.title||"";
      const path=nodePath(node);
      const url=String(node?.url||"");
      return isPrecinct(title,path) ||
        /ZM_Zones_Precincts_/i.test(url);
    };
    const isMbrcZoningReportLayer=node=>{
      const title=node?.title||"";
      const path=nodePath(node);
      const url=String(node?.url||"");
      if(isMbrcNeighbourhoodReportLayer(node)) return false;
      return isZoning(title,path) ||
        /ZM_Zones_Dissolved_/i.test(url);
    };
    const isBushfire=(t,p="")=>/\b(bush[-\s]?fire|bushfire|bush\s*fire|wild[-\s]?fire|fire\s*hazard)\b/i.test(inText(t,p));
    const isFFDI=(t,p="")=>/\bffdi\b|fire\s*danger\s*index|forest\s*fire\s*danger\s*index/i.test(inText(t,p));
    const planKey=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"");
    const MBRC_PLANNING_LINKS=[
      {key:planKey("General residential zone code"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/116/0/0/0/90"},
      {key:planKey("General residential"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/116/0/0/0/90"},
      {key:planKey("Rural residential zone code"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/0/0/90"},
      {key:planKey("Rural residential"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/0/0/90"},
      {key:planKey("Rural zone code"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/0/0/90"},
      {key:planKey("Rural zone"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/0/0/90"},
      {key:planKey("Rural"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/0/0/90"},
      {key:planKey("Suburban neighbourhood precinct"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/137/0/0/0/90"},
      {key:planKey("Suburban neighbourhood"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/137/0/0/0/90"},
      {key:planKey("Coastal communities precinct"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/138/0/0/0/90"},
      {key:planKey("Coastal communities"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/138/0/0/0/90"},
      {key:planKey("Next generation neighbourhood precinct"),url:"http://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/136/0/0/0/90"},
      {key:planKey("Next generation neighbourhood"),url:"http://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/136/0/0/0/90"},
      {key:planKey("Urban neighbourhood precinct"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/135/0/0/0/90"},
      {key:planKey("Urban neighbourhood"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/135/0/0/0/90"}
    ];
    const MBRC_CURRENT_SCHEME_URL="https://www.moretonbay.qld.gov.au/Services/Building-Development/Planning-Schemes/MBRC/MBRC-Planning-Scheme-Online";
    const MBRC_DWELLING_HOUSE_CODE_URL="https://www.moretonbay.qld.gov.au/files/assets/public/v/2/services/building-development/mbrc-plan/v7/mbrc-planning-scheme-part-9.3.1.pdf";
    const MBRC_DWELLING_POLICY_CHANGES_URL="https://www.moretonbay.qld.gov.au/Services/Building-Development/Planning-Schemes/MBRC/Info-Sheets/Dwelling-House/Dwelling-House-Policy-Changes";
    const MBRC_RURAL_RESIDENTIAL_CODE_URL="https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/0/0/90";
    const MBRC_RURAL_ZONE_CODE_URL="https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/0/0/90";
    const MBRC_DOMESTIC_OUTBUILDINGS_INFO_URL="https://www.moretonbay.qld.gov.au/Services/Building-Development/Planning-Schemes/MBRC/Info-Sheets/Domestic-Outbuildings";
    const QDC_MP12_URL="https://www.housing.qld.gov.au/__data/assets/pdf_file/0012/4305/mp1-2.pdf";
    const SUBURBAN_PRECINCT_KEY=planKey("Suburban neighbourhood precinct");
    const SUBURBAN_NEIGHBOURHOOD_KEY=planKey("Suburban neighbourhood");
    const NEXTGEN_PRECINCT_KEY=planKey("Next generation neighbourhood precinct");
    const NEXTGEN_NEIGHBOURHOOD_KEY=planKey("Next generation neighbourhood");
    const URBAN_PRECINCT_KEY=planKey("Urban neighbourhood precinct");
    const URBAN_NEIGHBOURHOOD_KEY=planKey("Urban neighbourhood");
    const RURAL_RESIDENTIAL_KEY=planKey("Rural residential");
    const RURAL_ZONE_KEY=planKey("Rural zone code");
    const RURAL_ZONE_NAME_KEY=planKey("Rural zone");
    const RURAL_ONLY_KEY=planKey("Rural");
    const SUBURBAN_PRECINCT_OVERLAY_LINKS=[
      {key:planKey("environmental"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/137/0/10590/0/90"},
      {key:planKey("Heritage and landscape character"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/137/0/10601/0/90"},
      {key:planKey("Heritage"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/137/0/10601/0/90"},
      {key:planKey("Local heritage place"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/137/0/10601/0/90"},
      {key:planKey("Overland flow path"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/137/0/10621/0/90"},
      {key:planKey("Scenic amenity"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/137/0/10629/0/90"},
      {key:planKey("Riparian and wetland setbacks"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/137/0/10627/0/90"}
    ];
    const NEXTGEN_PRECINCT_OVERLAY_LINKS=[
      {key:planKey("environmental"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/136/0/11448/0/90"},
      {key:planKey("Heritage and landscape character"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/136/0/11459/0/90"},
      {key:planKey("Heritage"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/136/0/11459/0/90"},
      {key:planKey("Local heritage place"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/136/0/11459/0/90"},
      {key:planKey("Overland flow path"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/136/0/11479/0/90"},
      {key:planKey("Riparian and wetland setbacks"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/136/0/11485/0/90"},
      {key:planKey("Scenic amenity"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/136/0/11487/0/90"}
    ];
    const URBAN_PRECINCT_OVERLAY_LINKS=[
      {key:planKey("environmental"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/135/0/12932/0/90"},
      {key:planKey("Heritage and landscape character"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/135/0/12939/0/90"},
      {key:planKey("Heritage"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/135/0/12939/0/90"},
      {key:planKey("Local heritage place"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/135/0/12939/0/90"},
      {key:planKey("Overland flow path"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/135/0/12956/0/90"},
      {key:planKey("Riparian and wetland setbacks"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/135/0/12962/0/90"},
      {key:planKey("Scenic amenity"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/135/0/12964/0/90"}
    ];
    const RURAL_RESIDENTIAL_OVERLAY_LINKS=[
      {key:planKey("Bushfire hazard"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14849/0/90"},
      {key:planKey("Bushfire"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14849/0/90"},
      {key:planKey("High potential bushfire intensity"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14849/0/90"},
      {key:planKey("Potential impact buffer"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14849/0/90"},
      {key:planKey("Environmental"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14855/0/90"},
      {key:planKey("Heritage and landscape character"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14867/0/90"},
      {key:planKey("Heritage"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14867/0/90"},
      {key:planKey("Local heritage place"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14867/0/90"},
      {key:planKey("Landslide"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14873/0/90"},
      {key:planKey("Overland flow path"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14891/0/90"},
      {key:planKey("Riparian and wetland setbacks"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14897/0/90"},
      {key:planKey("Scenic amenity"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/111/0/14899/0/90"}
    ];
    const RURAL_ZONE_OVERLAY_LINKS=[
      {key:planKey("Bushfire"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14111/0/90"},
      {key:planKey("Bushfire hazard"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14111/0/90"},
      {key:planKey("High potential bushfire intensity"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14111/0/90"},
      {key:planKey("Potential impact buffer"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14111/0/90"},
      {key:planKey("Environmental"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14117/0/90"},
      {key:planKey("Heritage and landscape character"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14129/0/90"},
      {key:planKey("Heritage"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14129/0/90"},
      {key:planKey("Local heritage place"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14129/0/90"},
      {key:planKey("Landslide hazard"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14135/0/90"},
      {key:planKey("Landslide"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14135/0/90"},
      {key:planKey("Overland flow path"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14153/0/90"},
      {key:planKey("Riparian and wetland setbacks"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14159/0/90"},
      {key:planKey("Scenic amenity"),url:"https://eplan.moretonbay.qld.gov.au/planningscheme/rules/0/112/0/14161/0/90"}
    ];
    const buildPlanningSchemeLink=(title,{zoneLabel}={})=>{
      const term=String(zoneLabel||title||"").trim();
      if(!term) return null;
      const key=planKey(term);
      for(const entry of MBRC_PLANNING_LINKS){
        if(key === entry.key || key.includes(entry.key)) return entry.url;
      }
      return null;
    };
    const findPlanningSchemeLink=(title,labels=[],contextText="")=>{
      const searchTerms=[title, ...labels].filter(Boolean);
      const contextKey=planKey(contextText);
      const hasSuburbanPrecinct=searchTerms.some(term=>{
        const key=planKey(term);
        return key.includes(SUBURBAN_PRECINCT_KEY) || key.includes(SUBURBAN_NEIGHBOURHOOD_KEY);
      }) || (contextKey && (contextKey.includes(SUBURBAN_PRECINCT_KEY) || contextKey.includes(SUBURBAN_NEIGHBOURHOOD_KEY)));
      const hasNextGenPrecinct=searchTerms.some(term=>{
        const key=planKey(term);
        return key.includes(NEXTGEN_PRECINCT_KEY) || key.includes(NEXTGEN_NEIGHBOURHOOD_KEY);
      }) || (contextKey && (contextKey.includes(NEXTGEN_PRECINCT_KEY) || contextKey.includes(NEXTGEN_NEIGHBOURHOOD_KEY)));
      const hasUrbanPrecinct=searchTerms.some(term=>{
        const key=planKey(term);
        return key.includes(URBAN_PRECINCT_KEY) || key.includes(URBAN_NEIGHBOURHOOD_KEY);
      }) || (contextKey && (contextKey.includes(URBAN_PRECINCT_KEY) || contextKey.includes(URBAN_NEIGHBOURHOOD_KEY)));
      const hasRuralResidential=searchTerms.some(term=>{
        const key=planKey(term);
        return key.includes(RURAL_RESIDENTIAL_KEY);
      }) || (contextKey && contextKey.includes(RURAL_RESIDENTIAL_KEY));
      const hasRuralZone=searchTerms.some(term=>{
        const key=planKey(term);
        return !key.includes(RURAL_RESIDENTIAL_KEY) && (key.includes(RURAL_ZONE_KEY) || key.includes(RURAL_ZONE_NAME_KEY) || key === RURAL_ONLY_KEY);
      }) || (contextKey && !contextKey.includes(RURAL_RESIDENTIAL_KEY) && (contextKey.includes(RURAL_ZONE_KEY) || contextKey.includes(RURAL_ZONE_NAME_KEY) || contextKey === RURAL_ONLY_KEY));
      const pickFromOverlayMap=(map)=>{
        for(const term of searchTerms){
          const key=planKey(term);
          for(const entry of map){
            if(key === entry.key || key.includes(entry.key)) return entry.url;
          }
        }
        if(contextKey){
          for(const entry of map){
            if(contextKey.includes(entry.key)) return entry.url;
          }
        }
        return null;
      };
      if(hasRuralResidential && !hasRuralZone){
        const link=pickFromOverlayMap(RURAL_RESIDENTIAL_OVERLAY_LINKS);
        if(link) return link;
      }
      if(hasRuralZone){
        const link=pickFromOverlayMap(RURAL_ZONE_OVERLAY_LINKS);
        if(link) return link;
      }
      if(hasSuburbanPrecinct && !hasNextGenPrecinct && !hasUrbanPrecinct){
        const link=pickFromOverlayMap(SUBURBAN_PRECINCT_OVERLAY_LINKS);
        if(link) return link;
      }
      if(hasNextGenPrecinct && !hasSuburbanPrecinct && !hasUrbanPrecinct){
        const link=pickFromOverlayMap(NEXTGEN_PRECINCT_OVERLAY_LINKS);
        if(link) return link;
      }
      if(hasUrbanPrecinct && !hasSuburbanPrecinct && !hasNextGenPrecinct){
        const link=pickFromOverlayMap(URBAN_PRECINCT_OVERLAY_LINKS);
        if(link) return link;
      }
      let link=buildPlanningSchemeLink(title);
      if(link) return link;
      for(const label of labels){
        link=buildPlanningSchemeLink(label,{zoneLabel:label});
        if(link) return link;
      }
      return null;
    };

    const kidsOf=n=>(n.layers?.toArray?.()??n.layers)||(n.sublayers?.toArray?.()??n.sublayers)||[];
    const featureLayerCache=new WeakMap();
    async function featureLayerFor(node){
      if(!node || typeof node.createFeatureLayer!=="function") return null;
      if(featureLayerCache.has(node)) return featureLayerCache.get(node);
      try{
        const fl=await node.createFeatureLayer();
        await fl?.load?.();
        featureLayerCache.set(node,fl);
        return fl;
      }catch{
        featureLayerCache.set(node,null);
        return null;
      }
    }
        const nodePath=n=>{const bits=[]; let cur=n; while(cur){bits.unshift(cur.title||cur.id||"node"); cur=cur.parent;} return bits.join(" / ");};
    const ALWAYS_ON_IDS=new Set();
    const utilityVisSnapshot = new Map();
    let utilitiesToggleState = false;
    let utilToggleBtn = null;

    function walkAny(node,cb,inheritedDNT=false){
      if(!node) return;
      const t=node.title||node.id||"", id=node.id||"", tg=node.portalItem?.tags||[];
      const flag=inheritedDNT||isDNT(t,id,tg);
      cb(node,flag);
      (kidsOf(node)||[]).forEach(ch=>walkAny(ch,cb,flag));
    }
    function getUtilityNodes(){
      const nodes=[];
      walkAny(view.map,(n,underDNT)=>{
        if(underDNT || !("visible" in n)) return;
        const t=n.title||"", p=nodePath(n), tg=n.portalItem?.tags||[];
        if(isUtility(t,n.id,tg,p) || isWaterOrSewer(p)) nodes.push(n);
      });
      return nodes;
    }
    function updateUtilityToggleLabel(){
      const btn = utilToggleBtn || document.getElementById("btnUtilityToggleMap");
      if(!btn) return;
      const on = utilitiesToggleState;
      btn.setAttribute("title", on ? "Hide utilities" : "Show utilities");
      btn.setAttribute("aria-pressed", String(on));
      btn.classList.toggle("active", on);
    }
    function setUtilitiesVisible(on){
      const nodes=getUtilityNodes();
      if(on){
        utilityVisSnapshot.clear();
        nodes.forEach(n=>{
          if(!utilityVisSnapshot.has(n)) utilityVisSnapshot.set(n, !!n.visible);
          try{ n.visible=true; }catch{}
          try{ n.listMode="show"; }catch{}
          let p=n.parent;
          while(p){
            if("visible" in p){ try{p.visible=true;}catch{} }
            p=p.parent;
          }
        });
      }else{
        nodes.forEach(n=>{
          const prev = utilityVisSnapshot.has(n) ? utilityVisSnapshot.get(n) : false;
          try{ n.visible=prev; }catch{}
        });
      }
      utilitiesToggleState = on;
      updateUtilityToggleLabel();
      try{ layerList.refresh(); }catch{}
    }
    function isPropertyBoundaryLayer(node){
      if(!node) return false;
      var tags = (node.portalItem && node.portalItem.tags) || node.tags || [];
      var hay = [
        node.title || "",
        node.id || "",
        node.url || "",
        (node.portalItem && node.portalItem.url) || "",
        Array.isArray(tags) ? tags.join(" ") : String(tags || ""),
        typeof nodePath === "function" ? nodePath(node) : ""
      ].join(" ").toLowerCase();
      return /\b(property[\s_-]*boundar|parcel[\s_-]*boundar|boundaries[\s_-]*[-\s]*parcel|land[\s_-]*parcel[\s_-]*property[\s_-]*framework|dcdb|cadast|cadastral|property_boundaries_(?:parcel|holding))\b/i.test(hay);
    }
    function keepPropertyBoundaryVisible(node){
      if(!isPropertyBoundaryLayer(node)) return false;
      if(suppressDuplicateQSpatialAddressLabel(node)) return true;
      if("visible" in node){ try{ node.visible=true; }catch(e){} }
      if("labelsVisible" in node){ try{ node.labelsVisible=true; }catch(e){} }
      if("listMode" in node){ try{ node.listMode="hide"; }catch(e){} }
      try{ node.minScale=0; node.maxScale=0; }catch(e){}
      if(node.type==="sublayer"){ try{ node.updateFromJSON({minScale:0,maxScale:0}); }catch(e){} }
      var p=node.parent;
      while(p){ if("visible" in p){ try{ p.visible=true; }catch(e){} } p=p.parent; }
      return true;
    }
    function forcePropertyBoundariesVisible(root){
      try{ walkAny(root,function(node){ keepPropertyBoundaryVisible(node); }); }catch(e){}
    }

    function keepOnHidden(node){ if(keepDuplicateBushfireHidden(node)) return; if("visible"in node){try{node.visible=true;}catch{}} if("listMode"in node){try{node.listMode="hide";}catch{}} try{node.minScale=0;node.maxScale=0;}catch{} if(node.type==="sublayer"){ try{ node.updateFromJSON({minScale:0,maxScale:0}); }catch{} } suppressDuplicateQSpatialAddressLabel(node); let p=node.parent; while(p){ if("visible"in p){try{p.visible=true;}catch{}} p=p.parent; } }
    function startHidden(node){ if(keepDuplicateBushfireHidden(node)) return; if(keepMBRCAddressLayerHidden(node)) return; if(keepMBRCDevelopmentApplicationLayerHidden(node)) return; if(isSppBushfireLayer(node)) return; if(keepPropertyBoundaryVisible(node)) return; if("visible"in node){try{node.visible=false;}catch{}} if("listMode"in node){try{node.listMode="show";}catch{} }}
    function addDevelopmentApplicationsLayer(map){
      try{
        if(!map || !map.layers) return;
        let existing=null;
        walkAny(map,node=>{
          if(isMBRCDevelopmentApplicationLayer(node)){
            keepMBRCDevelopmentApplicationLayerHidden(node);
            if(!existing) existing=node;
          }
        });
        if(existing) return;
        const layer = new FeatureLayer({
          id: "mbrc_dev_apps",
          title: "Development Applications",
          url: MBRC_DEV_APPS_URL,
          visible: false,
          listMode: "hide",
          outFields: ["*"]
        });
        map.add(layer);
      }catch(e){
        console.warn("Development Applications layer add failed", e);
      }
    }
    function addMBRCAddressLayer(map){
      try{
        if(!map || !map.layers) return;
        let existing=null;
        walkAny(map,node=>{ if(!existing && isMBRCAddressLayer(node)) existing=node; });
        if(existing){
          keepMBRCAddressLayerHidden(existing);
          return;
        }
        mbrcAddressLayer.id = "mbrc_addresses_live";
        mbrcAddressLayer.title = "Addresses";
        keepMBRCAddressLayerHidden(mbrcAddressLayer);
        map.add(mbrcAddressLayer);
      }catch(e){
        console.warn("MBRC address layer add failed", e);
      }
    }
    function enforceOverlayRules(){ walkAny(webmap,(node,underDNT)=>{ if(node.type==="graphics"){try{node.listMode="hide";}catch{} return;} if(!("visible"in node)) return; underDNT?keepOnHidden(node):startHidden(node); }); }
    ;[300,900,1800,3500].forEach(ms=> setTimeout(()=>{ try{ensureSppBushfireLayer(); ensureMbrcBushfireLayer(); enforceOverlayRules();}catch{} },ms));

    async function initialiseWebMap(){
      showLoading(true);
      try{
        await webmap.load();
        await suppressLoadedQSpatialAddressLayer(webmap);
        addMBRCAddressLayer(webmap);
        addDevelopmentApplicationsLayer(webmap);
        ensureSppBushfireLayer(); ensureMbrcBushfireLayer(); enforceOverlayRules();
        try{ await view.when(); }catch{}
      }catch(e){
        console.warn("WebMap auth/fail; fallback basemap",e);
        webmap=new WebMap({basemap:"streets-vector"});
        webmap.add(selLayer);
        webmap.add(sppBushfireLayer);
        webmap.add(mbrcBushfireLayer);
        addMBRCAddressLayer(webmap);
        addDevelopmentApplicationsLayer(webmap);
        view.map=webmap;
      } finally {
        showLoading(false);
      }
    }

    const mapStartupReady = initialiseWebMap();
view.ui.add(new Home({view}),"top-left");
    view.ui.add(new ScaleBar({view,unit:"metric"}),"bottom-left");
    const getMeasurementParcelSnappingLayers = async ()=>{
      try{ await mapStartupReady; }catch{}
      const matches=[];
      try{
        walkAny(view.map,node=>{
          if(matches.length || node?.type!=="feature") return;
          const url=String(node.url||"");
          if(/\/MBRC_Property_Boundaries\/FeatureServer(?:\/\d+)?\/?$/i.test(url)) matches.push(node);
        });
      }catch{}
      return matches;
    };
    installLiveMeasurementTool(view,{
      arcgisVersion:"4.34",
      getSnappingLayers:getMeasurementParcelSnappingLayers,
      snappingDistance:12
    });
    const layerList=new LayerList({view,listItemCreatedFunction(e){
      const item=e.item, node=item.sublayer||item.layer;
      if(!node) return;
      if(isQueenslandStateBushfireLayer(node)){ try{node.listMode="show";}catch{} item.panel={content:"legend",open:false}; return; }
      if(keepDuplicateBushfireHidden(node)){ item.visible=false; item.panel=null; return; }
      if(node.type==="graphics"){ item.visible=false; item.panel=null; try{node.listMode="hide";}catch{} return; }
      let cur=node, inDNT=false;
      while(cur){ const t=cur.title||"", i=cur.id||"", tg=cur.portalItem?.tags||[]; if(isDNT(t,i,tg)){ inDNT=true; break; } cur=cur.parent; }
      if(keepMBRCAddressLayerHidden(node)){ item.visible=false; item.panel=null; return; }
      if(keepMBRCDevelopmentApplicationLayerHidden(node)){ item.visible=false; item.panel=null; return; }
      if(isHiddenSystemLayer(node.title,node.id)){ keepOnHidden(node); item.visible=false; item.panel=null; return; }
      if(inDNT||isPropertyBoundaryLayer(node)){ keepOnHidden(node); item.visible=false; item.panel=null; }
      else{ try{node.listMode="show";}catch{} item.panel={content:"legend"}; }
    }});
    view.ui.add(new Expand({view,content:layerList,expandIconClass:"esri-icon-layers",expanded:false}),"top-right");
    const refreshPlanningSchemeLayerList=()=>{
      try{
        organizePlanningSchemeLayers(view?.map||webmap,GroupLayer);
        layerList.refresh();
      }catch{}
    };
    [500,1500,3500,7000,12000].forEach(delay=>setTimeout(refreshPlanningSchemeLayerList,delay));

    utilToggleBtn = (()=>{
      const btn=document.createElement("button");
      btn.id="btnUtilityToggleMap";
      btn.type="button";
      btn.className="esri-widget esri-widget--button util-toggle-btn";
      btn.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M12 3.5c-3.2 4-5.5 7.2-5.5 9.7A5.5 5.5 0 0 0 12 18.7a5.5 5.5 0 0 0 5.5-5.5c0-2.5-2.3-5.7-5.5-9.7z"></path>
      </svg>`;
      btn.addEventListener("click",()=> setUtilitiesVisible(!utilitiesToggleState));
      updateUtilityToggleLabel();
      return btn;
    })();
    view.ui.add(utilToggleBtn,{position:"top-right",index:1});


    view.ui.add(new Expand({view,content:createCouncilMapLegend(view, Legend),expandIconClass:"esri-icon-legend"}),"top-right");
    view.ui.add(new Expand({view,content:createCouncilBasemapGallery(view, BasemapGallery, Basemap),expandIconClass:"esri-icon-basemap"}),"top-right");
    view.ui.add(new Fullscreen({view}),"top-right");

    /* --- Search widget --- */
    const search=new Search({
      view,
      includeDefaultSources:false,
      popupEnabled:false,
      resultGraphicEnabled:false,
      allPlaceholder:"Search address or Lot/Plan (e.g., 12/SP12345)",
      suggestionsEnabled:true,
      minSuggestCharacters:1
    });
    view.ui.add(search,{position:"top-right",index:0});

    /* ---------------- Status ---------------- */
    view.watch("extent",()=>{ const c=view.center; setText("statusCoords",`Coords: ${c.longitude.toFixed(5)}, ${c.latitude.toFixed(5)}`); setText("statusZoom",`Zoom: ${view.zoom.toFixed(1)}`); setText("statusScale",`Scale: 1:${Math.round(view.scale)}`); });

    /* ---------------- Parcel selection ---------------- */
    const parseNumberLike=raw=>{ if(raw==null) return null; let s=String(raw).trim(); if(!s) return null; const hasHA=/(^|[^a-z])ha([^a-z]|$)/i.test(s)||/\bhectare(s)?\b/i.test(s); s=s.replace(/,/g,"").replace(/square\s*met(re|er)s?/ig,"").replace(/m2|m\u00B2|sqm|sq\.?m/ig,"").trim(); let n=parseFloat(s); if(isNaN(n)) return null; if(hasHA) n*=10000; return n; };
    function getLotAreaSqm(attrs){ const strong=["LOT_AREA_M2","LOT_SIZE_M2","LOT_SIZE_SQM","LOT_AREA_SQM","AREA_SQM","SITE_AREA_SQM","LAND_AREA_SQM","LOT_AREA","LOT_SIZE","SITE_AREA","LAND_AREA","AREA_M2","AREA (M2)","AREA(M2)","AREA_M^2","AREA_HA","HECTARES"]; for(const k of strong){ const v=k in attrs?parseNumberLike(attrs[k]):null; if(v!=null){ if(v>0&&v<50&&(k==="AREA_HA"||k==="HECTARES")) return v*10000; return v; } } for(const k2 in attrs){ const v2=attrs[k2]; if(/(lot|site|land).*area/i.test(k2)||/area.*(sqm|m2|m\^2|square)/i.test(k2)||(/(lot|site).*size/i.test(k2))){ const val=parseNumberLike(v2); if(val) return val; } } return null; }
    function parseParcelMeta(attrs){
      const keys=rx=>Object.keys(attrs).find(k=>rx.test(k));
      const lot=attrs["LOT"]??attrs["LOTNO"]??attrs["LOT_NO"]??attrs["LOTNUMBER"]??(keys(/^lot[\w_]*$/i)&&String(attrs[keys(/^lot[\w_]*$/i)]));
      const plan=attrs["PLAN"]??attrs["PLAN_"]??attrs["PLANNO"]??attrs["PLAN_NO"]??(keys(/^plan[\w_]*$/i)&&String(attrs[keys(/^plan[\w_]*$/i)]));
      let lotplan=_pick(attrs, LOTPLAN_FIELDS);
      if(!lotplan && lot && plan) lotplan=lot+"/"+plan;
      if(!lotplan){
        for(const key in attrs){
          const s=String(attrs[key]||"").toUpperCase();
          const m=s.match(/\b(\d+)\s*\/\s*([A-Z]{1,4}\s*\d{1,8})\b/);
          if(m){ lotplan=m[1]+"/"+m[2].replace(/\s+/g,""); break; }
        }
      }
      return {lot,plan,lotplan};
    }
    const geomAreaSqmSafe=g=>{ try{ const a=Math.abs(geometryEngine.planarArea(g,"square-meters")||0); return a>0?a:null; }catch{ return null; } };
    function matchesLotPlan(feature, lot, plan){
      try{ return isExactCadastralLotPlan(feature, lot, plan); }
      catch{ return false; }
    }
    function isExactLotPlan(feature, lot, plan){
      try{
        return matchesLotPlan(feature, lot, plan);
      }catch{ return false; }
    }

    function smartJoin(parts){ return parts.filter(Boolean).join(" ").replace(/\s+/g," ").trim(); }
    const _get = (o, ks) => { for (const k of ks) if (k in o && String(o[k] ?? "").trim()) return String(o[k]).trim(); return null; };

    function parseCouncil(attrs){
      if(!attrs) return null;
      const first=(...keys)=>{ for(const k of keys){ if(k in attrs){ const v=String(attrs[k]??"").trim(); if(v) return v; } } return null; };
      return first("COUNCIL","COUNCIL_NAME","LGA","LGA_NAME","LOCAL_GOVERNMENT_AREA","AUTHORITY","ADMIN_BODY") || "Moreton Bay Regional Council";
    }

    /* ===== Address helpers ===== */
    const ADDR_DEBUG = false;

    const FULL_ADDR_FIELDS = [
      "FULL_ADDRESS","ADDRESS_FULL","GNAF_FULL_ADDRESS","GNAF_ADDRESS",
      "SITE_ADDRESS","PROPERTY_ADDRESS","PROP_ADDRESS","PRIMARY_ADDRESS",
      "ADDR_FULL","ADDR_LABEL","ADDRESS","STREET_ADDRESS","POSTAL_ADDRESS",
      "FULLADDR","FULL_ADD","FULL_ADDRE","SITE_ADDR","SITE_ADD","PROP_ADD",
      "PROPERTY_ADDR","PROPERTY_ADD","ADDRESS1","ADDRESS_1","ADDR1"
    ];

    const PART_FIELDS = {
      unit:  ["UNIT_NO","UNIT_NUMBER","UNIT","APARTMENT","FLAT","SUITE","SUB_UNIT","APT","FLAT_NO","UNITNO","UNITNUM"],
      numP:  ["HOUSE_PREFIX","NUMBER_PREFIX","ADDR_NUM_PREFIX","NUMBER_PRE","NO_PRE","HSE_PRE"],
      num:   ["HOUSE_NO","HOUSE_NUMBER","STREET_NO","STREET_NUMBER","PRIMARY_NO","PROPERTY_NO","NUMBER","HSE_NO","HSE_NUM","ADDR_NO"],
      numS:  ["HOUSE_SUFFIX","NUMBER_SUFFIX","ADDR_NUM_SUFFIX","NUMBER_SUF","NO_SUF","HSE_SUF"],
      stNm:  ["STREET_NAME","ST_NAME","ROAD_NAME","RD_NAME","ADD_STREET_NAME","STREET","ST_NAM","RD_NAM"],
      stTp:  ["STREET_TYPE","ST_TYPE","ROAD_TYPE","RD_TYPE","ADDR_TYPE","ST_TYP","RD_TYP"],
      stSf:  ["STREET_SUFFIX","ST_SUFFIX","ROAD_SUFFIX","RD_SUFFIX","ST_SUF","RD_SUF"],
      suburb:["SUBURB","SUBURB_NAME","LOCALITY","LOCALITY_NAME","TOWN","CITY","SUB_NAME","LOCALITY_N"],
      state: ["STATE","STATE_ABBR","STATE_CODE"],
      post:  ["POSTCODE","POST_CODE","ZIP","PSTCODE","PST_CD"]
    };

    const LOTPLAN_FIELDS = [
      "LOT/PLAN","LOT_PLAN","LOT_PLAN_NO","LOTPLAN","LOTPLAN_NO","LOTPLAN_TXT","LOT_PLAN_TXT","LOT_PLAN_TEXT","LOTPLAN_TEXT"
    ];

    function _pick(attrs, keys){
      if(!attrs) return null;
      const keyMap = {};
      for(const k of Object.keys(attrs)){
        keyMap[String(k).toLowerCase()] = k;
      }
      for(const k of keys){
        const key = (k in attrs) ? k : keyMap[String(k).toLowerCase()];
        if(key){
          const v = String(attrs[key] ?? "").trim();
          if(v && v.toUpperCase()!=="NULL") return v;
        }
      }
      return null;
    }
    const _smartJoin = smartJoin;

    function buildAddressFromParts(attrs){
      const unit=_pick(attrs,PART_FIELDS.unit);
      const numP=_pick(attrs,PART_FIELDS.numP);
      const num =_pick(attrs,PART_FIELDS.num);
      const numS=_pick(attrs,PART_FIELDS.numS);
      const stNm=_pick(attrs,PART_FIELDS.stNm);
      const stTp=_pick(attrs,PART_FIELDS.stTp);
      const stSf=_pick(attrs,PART_FIELDS.stSf);
      const suburb=_pick(attrs,PART_FIELDS.suburb);
      const state=_pick(attrs,PART_FIELDS.state) || "QLD";
      const post =_pick(attrs,PART_FIELDS.post);

      const line1=_smartJoin([ unit ? (unit+"/") : null, _smartJoin([numP,num,numS]), _smartJoin([stNm,stTp,stSf]) ]);
      const line2=_smartJoin([ suburb, state, post ]);
      return _smartJoin([line1,line2]) || null;
    }

    function parseAddress(attrs){
      if(!attrs) return null;
      for(const f of FULL_ADDR_FIELDS){
        const v = attrs[f];
        if(v!=null){
          const s = String(v).trim();
          if(s && s.toUpperCase()!=="NULL") return s;
        }
      }
      for(const f of LOTPLAN_FIELDS){
        const s = String(attrs[f] ?? "").trim();
        if(/\d{1,5}\s+[A-Za-z].*\d{4}\b/.test(s)) return s;
      }
      const built = buildAddressFromParts(attrs);
      if(built) return built;
      for(const k in attrs){
        const v = String(attrs[k]??"").trim();
        if(!v) continue;
        const m=v.match(/\b\d{1,5}\s+[A-Za-z][A-Za-z\s.'-]+(?:\b(St|Street|Rd|Road|Ave|Avenue|Dr|Drive|Cres|Court|Ct|Lane|Ln|Terrace|Ter|Way|Pde|Parade)\b)[^,;]*?(?:,\s*[A-Za-z][A-Za-z\s.'-]+)?(?:\s+(?:QLD|Queensland))?\s*\d{4}\b/i);
        if(m) return m[0].replace(/\s+/g," ").trim();
      }
      return null;
    }

    function ensureSuburbInAddress(addr, attrs){
      if(!addr) return addr;
      const _p = (obj, keys)=>{
        for(const k of keys){
          if(k in obj){
            const v=String(obj[k]??"").trim();
            if(v && v.toUpperCase()!=="NULL") return v;
          }
        }
        return null;
      };
      const suburb=_p(attrs||{}, PART_FIELDS.suburb);
      const state=_p(attrs||{}, PART_FIELDS.state) || "QLD";
      const post =_p(attrs||{}, PART_FIELDS.post);

      if(!suburb) return addr;

      const norm = s => String(s||"").toUpperCase().replace(/[,\s]+/g," ").trim();
      if (norm(addr).includes(norm(suburb))) return addr;

      const rxTail = new RegExp(String.raw`(?:,\s*)?(?:QLD|Queensland)\s*${post?String.raw`\b${post}\b`:''}\s*$`,"i");
      const tailWanted = `${suburb} ${state}${post?` ${post}`:""}`;

      if (rxTail.test(addr)){
        return addr.replace(rxTail, `, ${tailWanted}`);
      }
      return `${addr.replace(/\s+,/g, ",")}, ${tailWanted}`;
    }

    function looksLikeAddressLayer(node){
      const hay = ((node.title||"")+" "+nodePath(node)).toLowerCase();
      return /\b(gnaf|address|addr|property\s*address|site\s*address|street\s*address|address\s*points|locality|suburb|road\s*centerline|road\s*centreline)\b/.test(hay);
    }

    async function scanAddressLayers(lotGeom){
      const nodesAll = flattenFeatureNodes();
      const primary = nodesAll.filter(n=>String(n?.url||"")===MBRC_ADDRESS_URL);
      const secondary = nodesAll.filter(n=>{
        if(keepDuplicateBushfireHidden(n)) return false;
        if(primary.includes(n)) return false;
        try{ return looksLikeAddressLayer(n); }catch{return false;}
      });
      const centroid = centroidOf(lotGeom);

      const scanList = async(nodes)=>{
        const candidates = [];
        for(const n of nodes){
          try{
            if(isSppBushfireLayer(n)) continue;
            await n.load();
            const outFields = ["*"];
            const r1 = await n.queryFeatures({
              geometry: lotGeom, spatialRelationship: "intersects",
              returnGeometry: false, outFields, maxRecordCountFactor: 3
            });
            (r1.features||[]).forEach(f=>{
              const addr = parseAddress(f.attributes);
              if(addr) candidates.push({addr, score: 3, layer:n});
            });
            if(centroid){
              const r2 = await n.queryFeatures({
                geometry: centroid, distance: 40, units: "meters",
                spatialRelationship: "intersects", returnGeometry: false,
                outFields, maxRecordCountFactor: 3
              });
              (r2.features||[]).forEach(f=>{
                const addr = parseAddress(f.attributes);
                if(addr) candidates.push({addr, score: 2, layer:n});
              });
            }
          }catch(e){
            if(ADDR_DEBUG) console.warn("Address layer failed:", n.title, e);
          }
        }
        candidates.sort((a,b)=>
          (b.score-a.score) ||
          ((/\d/.test(b.addr)?1:0)-(/\d/.test(a.addr)?1:0)) ||
          (b.addr.length-a.addr.length)
        );
        return candidates;
      };

      let candidates = await scanList(primary);
      if(!candidates.length){
        candidates = await scanList(secondary);
      }
      if(ADDR_DEBUG) console.log("Address candidates:", candidates);
      return candidates.length ? candidates[0].addr : null;
    }

    function isLikelyStreetAddress(s){
      if(!s) return false;
      const v = String(s).trim();
      if(!v) return false;
      return /\b\d{1,5}\s+[A-Za-z][A-Za-z\s.'-]+(?:\b(St|Street|Rd|Road|Ave|Avenue|Dr|Drive|Cres|Court|Ct|Lane|Ln|Terrace|Ter|Way|Pde|Parade)\b)/i.test(v);
    }

    async function resolveBestAddress(geom, parcelFeature, hintAddress){
      try{ return await resolveUniformReportAddress(geom,parcelFeature,hintAddress); }
      catch(error){ console.warn("Shared report address resolution failed; using MBRC fallback",error); }
      let addr = parcelFeature ? parseAddress(parcelFeature.attributes||{}) : null;
      let weak = !addr || addr.trim().length<=4 || /^[A-Z]{2,3}$/.test(addr.trim()) || !isLikelyStreetAddress(addr);

      const normAddr = s=>String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
      if(hintAddress && isLikelyStreetAddress(hintAddress)){
        const hint = String(hintAddress).trim();
        if(!addr || normAddr(addr) !== normAddr(hint)){
          addr = hint;
          weak = false;
        }
      }

      if(weak){
        try{
          const fromLayers = await scanAddressLayers(geom);
          if(fromLayers) addr = fromLayers;
        }catch(e){
          if(ADDR_DEBUG) console.warn("scanAddressLayers error:", e);
        }
      }

      if(!addr || addr.trim().length<=4){
        try{
          const cen = centroidOf(geom);
          if(cen){
            const res = await locator.locationToAddress(GEOCODER_URL,{location:cen});
            addr = res?.address || res?.attributes?.Match_addr || res?.attributes?.LongLabel || res?.attributes?.Address || addr;
          }
        }catch(e){
          if(ADDR_DEBUG) console.warn("reverse geocode failed:", e);
        }
      }

      addr = ensureSuburbInAddress(addr, parcelFeature?.attributes || {});
      return addr || "Address unavailable";
    }

    function flattenFeatureNodes(){ const out=[]; walkAny(view.map,(n)=>{ if(n && (n.type==="feature"||n.type==="sublayer") && (typeof n.queryFeatures==="function" || typeof n.queryFeatureCount==="function")) out.push(n); }); return out; }
    const PARCEL_FIELD_RX=/\b(LOT(?:_?PLAN)?|LOT\/PLAN|LOTNO|LOT_NO|LOTNUMBER|LOT_NUM|LOTNUM|PLAN|PLAN_NO|PLANNO|LOT_PLAN|LOTPLAN|LOT_PLAN_TXT|LOTPLAN_TXT|PARCEL|PARCEL_ID|PROP(?:ERTY)?_?ID?)\b/i;
    function hasParcelFields(node){
      try{
        const flds=node.fields||[];
        return flds.some(f=>PARCEL_FIELD_RX.test(String(f.name||"")));
      }catch{return false;}
    }
    const looksLikeParcelLayer=node=>{
      const hay=((node.title||"")+" "+nodePath(node)+" "+(node.url||"")).toLowerCase();
      return /(cadast|parcel|dcdb|lot|property)/i.test(hay);
    };

    async function findParcelAtPoint(point){
      const all=flattenFeatureNodes();
      const pref=[],rest=[];
      for(const n of all){
        try{
          if(isSppBushfireLayer(n)) continue;
          await n.load();
          if(n.geometryType!=="polygon") continue;
          (looksLikeParcelLayer(n)||hasParcelFields(n)?pref:rest).push(n);
        }catch{}
      }
      const parcelLayers=pref.filter(n=>!isQueenslandFfdiLayer(n));
      const layers=parcelLayers.length?parcelLayers:rest.filter(n=>!isQueenslandFfdiLayer(n));
      const collect=async(opts)=>{ const out=[]; for(const L of layers){ try{ const r=await L.queryFeatures({...opts,returnGeometry:true,outFields:["*"],maxRecordCountFactor:2}); (r.features||[]).forEach(f=>out.push({layer:L,feature:f})); }catch{} } return out; };
      let cand=await collect({geometry:point,spatialRelationship:"intersects"});
      let contains=cand.filter(({feature})=>{ try{ return geometryEngine.contains(feature.geometry,point); }catch{ return false; } });
      if(contains.length){
        let best=contains[0], bestD=Infinity;
        for(const c of contains){ let d=Infinity; try{ const cen=centroidOf(c.feature.geometry); d=geometryEngine.distance(point,cen)||Infinity; }catch{} if(d<bestD){ best=c; bestD=d; } }
        return best.feature;
      }
      cand=await collect({geometry:point,distance:1.5,units:"meters",spatialRelationship:"intersects"});
      if(cand.length){
        let best=cand[0], bestD=Infinity;
        for(const c of cand){ let d=Infinity; try{ const near=geometryEngine.nearestCoordinate(c.feature.geometry,point); d=near?.distance??Infinity; }catch{} if(d<bestD){ best=c; bestD=d; } }
        return best.feature;
      }
      return null;
    }

    let lastParcelInfo={feature:null,lotText:"--",areaText:"-- "+M2,classText:"--",addressText:"--",councilText:"Moreton Bay Regional Council"};

    function updateSummaryPanel(){
      setText("sumLot", lastParcelInfo.lotText || "--");
      setText("sumArea", lastParcelInfo.areaText || ("-- "+M2));
      setText("sumClass", lastParcelInfo.classText || "--");
      setText("sumAddress", lastParcelInfo.addressText || "--");
      setText("sumCouncil", lastParcelInfo.councilText || "Moreton Bay Regional Council");
      showPropertyInfoPopup(view, lastParcelInfo);
      updateMbrcSetbacksPanel();
    }

    function outlineSelection(geom){
      selLayer.removeAll();
      if(!geom) return;
      selLayer.add(new Graphic({geometry:geom,symbol:{type:"simple-fill",color:[0,0,0,0],outline:{color:"#2054d4",width:2}}}));
    }
    function parcelInfoFromFeature(feat){
      const attrs=feat?.attributes||{};
      const meta=parseParcelMeta(attrs);
      const lotplan=meta.lotplan || ((meta.lot||meta.plan)?[meta.lot,meta.plan].filter(Boolean).join("/"):"--");
      const area=getLotAreaSqm(attrs) ?? geomAreaSqmSafe(feat.geometry) ?? null;
      const cls=(area!=null && area<450)?"Small lot":"Standard lot";
      let address=parseAddress(attrs) || "--";
      if(address && address!=="--") address = ensureSuburbInAddress(address, attrs);
      const council=parseCouncil(attrs) || "Moreton Bay Regional Council";
      return { lotText:lotplan||"--", areaText:area!=null?(Math.round(area).toLocaleString()+" "+M2):("-- "+M2), classText:cls, addressText:address, councilText:council };
    }
    function updateBadgesFromFeature(feat){
      const info=parcelInfoFromFeature(feat);
      if($("lotBadge")) $("lotBadge").textContent="Lot: "+info.lotText;
      if($("areaBadge")) $("areaBadge").textContent="Area: "+info.areaText;
      if($("classBadge")) $("classBadge").textContent="Class: "+info.classText;
      lastParcelInfo={feature:feat,...info};
      updateSummaryPanel();
    }

    let lastMbrcSetbackContext={zone:null,precinct:null,labels:[],source:"pending"};

    function lotAreaForSetbacks(feat, info=lastParcelInfo){
      const attrs = feat?.attributes || {};
      return getLotAreaSqm(attrs)
        ?? geomAreaSqmSafe(feat?.geometry)
        ?? parseNumberLike(info?.areaText)
        ?? null;
    }

    function setbackWallHeightFromInput(raw){
      const parsed = parseNumberLike(raw);
      return parsed != null && parsed > 0 ? parsed : 4.5;
    }

    function currentMbrcSetbackWallHeight(){
      return setbackWallHeightFromInput($("mbrcSetbackWallHeight")?.value);
    }

    function metresText(v, decimals=3){
      if(v == null || !Number.isFinite(Number(v))) return "--";
      return Number(v).toFixed(decimals).replace(/\.?0+$/,"") + " m";
    }

    function ringArea2D(points){
      if(!points?.length) return 0;
      let sum = 0;
      for(let i=0;i<points.length;i++){
        const a = points[i], b = points[(i+1)%points.length];
        sum += (a[0] * b[1]) - (b[0] * a[1]);
      }
      return sum / 2;
    }

    function largestOuterRing(geom){
      const rings = geom?.rings || [];
      if(!rings.length) return null;
      let best = null, bestArea = 0;
      for(const ring of rings){
        if(!Array.isArray(ring) || ring.length < 3) continue;
        const area = Math.abs(ringArea2D(ring));
        if(area > bestArea){ best = ring; bestArea = area; }
      }
      return best;
    }

    function localMetricPointsForRing(geom){
      const ring = largestOuterRing(geom);
      if(!ring) return null;
      const pts = ring
        .filter(p=>Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
        .map(p=>[Number(p[0]), Number(p[1])]);
      if(pts.length < 3) return null;
      const originX = pts.reduce((s,p)=>s+p[0],0) / pts.length;
      const originY = pts.reduce((s,p)=>s+p[1],0) / pts.length;
      const wkid = geom?.spatialReference?.wkid;
      if(wkid === 4326){
        const latRad = originY * Math.PI / 180;
        const xScale = 111320 * Math.cos(latRad);
        const yScale = 110540;
        return pts.map(([x,y])=>[(x-originX)*xScale, (y-originY)*yScale]);
      }
      const r = 6378137;
      const latRad = 2 * Math.atan(Math.exp(originY / r)) - Math.PI / 2;
      const scale = Math.max(0.2, Math.cos(latRad));
      return pts.map(([x,y])=>[(x-originX)*scale, (y-originY)*scale]);
    }

    function orientedLotMetrics(geom, areaSqm){
      const pts = localMetricPointsForRing(geom);
      if(!pts?.length) return null;
      const angles = [];
      const seen = new Set();
      for(let i=0;i<pts.length;i++){
        const a = pts[i], b = pts[(i+1)%pts.length];
        const dx = b[0]-a[0], dy = b[1]-a[1];
        if(Math.hypot(dx,dy) < 0.25) continue;
        let angle = Math.atan2(dy, dx);
        angle = ((angle % (Math.PI/2)) + (Math.PI/2)) % (Math.PI/2);
        const key = Math.round(angle * 10000);
        if(seen.has(key)) continue;
        seen.add(key);
        angles.push(angle);
      }
      if(!angles.length) angles.push(0);

      let best = null;
      for(const angle of angles){
        const c = Math.cos(angle), s = Math.sin(angle);
        let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
        for(const [x,y] of pts){
          const rx = x*c + y*s;
          const ry = -x*s + y*c;
          if(rx<minX) minX=rx;
          if(rx>maxX) maxX=rx;
          if(ry<minY) minY=ry;
          if(ry>maxY) maxY=ry;
        }
        const w = maxX-minX, h = maxY-minY;
        const rectArea = w*h;
        if(!best || rectArea < best.rectArea){
          best = {rectArea, shortSide:Math.min(w,h), longSide:Math.max(w,h)};
        }
      }
      if(!best || !best.shortSide || !best.longSide) return null;
      const avgWidth = areaSqm && best.longSide ? areaSqm / best.longSide : best.shortSide;
      const width = Math.max(0, avgWidth || best.shortSide);
      const depth = areaSqm && width ? areaSqm / width : best.longSide;
      return {
        width,
        frontage: width,
        depth,
        boundingWidth: best.shortSide,
        boundingDepth: best.longSide,
        method: "oriented parcel estimate"
      };
    }

    function estimateLotDimensionsForSetbacks(geom, areaSqm){
      const oriented = orientedLotMetrics(geom, areaSqm);
      if(oriented) return oriented;
      try{
        const ext = geom?.extent;
        if(!ext) return null;
        const a = Math.abs(Number(areaSqm) || 0);
        const w = Math.abs((ext.xmax ?? 0) - (ext.xmin ?? 0));
        const h = Math.abs((ext.ymax ?? 0) - (ext.ymin ?? 0));
        if(!w || !h) return null;
        const sr = geom?.spatialReference?.wkid;
        let scale = 1;
        if(sr !== 4326){
          const y = ((ext.ymin ?? 0) + (ext.ymax ?? 0)) / 2;
          const r = 6378137;
          const latRad = 2 * Math.atan(Math.exp(y / r)) - Math.PI / 2;
          scale = Math.max(0.2, Math.cos(latRad));
        }
        const shortSide = Math.min(w, h) * scale;
        const longSide = Math.max(w, h) * scale;
        const avgWidth = a && longSide ? a / longSide : shortSide;
        return {
          width: avgWidth || shortSide,
          frontage: avgWidth || shortSide,
          depth: a && (avgWidth || shortSide) ? a / (avgWidth || shortSide) : longSide,
          boundingWidth: shortSide,
          boundingDepth: longSide,
          method: "extent estimate"
        };
      }catch{
        return null;
      }
    }

    function formatSetbackArea(areaSqm){
      return areaSqm != null ? `${Math.round(areaSqm).toLocaleString()} ${M2}` : `-- ${M2}`;
    }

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

    function qdcNarrowFrontageRow(frontage){
      if(frontage == null || frontage > 15) return null;
      return QDC_NARROW_FRONTAGE_TABLE.find(r=>frontage > r.min && frontage <= r.max) || QDC_NARROW_FRONTAGE_TABLE[QDC_NARROW_FRONTAGE_TABLE.length-1];
    }

    function qdcSideRearSetbackFor(height, frontage){
      const h = Math.max(0, Number(height) || 0);
      const narrow = qdcNarrowFrontageRow(frontage);
      if(h <= 4.5){
        return {
          value: narrow ? narrow.low : 1.5,
          basis: narrow ? `QDC Table A2 narrow frontage band ${narrow.label}` : "QDC A2(a)(i)"
        };
      }
      if(h <= 7.5){
        return {
          value: narrow ? narrow.mid : 2,
          basis: narrow ? `QDC Table A2 narrow frontage band ${narrow.label}` : "QDC A2(a)(ii)"
        };
      }
      return {
        value: 2 + (0.5 * Math.ceil((h - 7.5) / 3)),
        basis: "QDC A2(a)(iii) and A2(b)(ii) for height over 7.5 m"
      };
    }

    function ruralResidentialSideRearFor(height){
      const h = Math.max(0, Number(height) || 0);
      if(h <= 3) return {value:1.5,basis:"wall height 3 m or less"};
      if(h <= 4.5) return {value:2,basis:"wall height greater than 3 m and up to 4.5 m"};
      return {value:4,basis:"wall height greater than 4.5 m"};
    }

    function mbrcWallBand(height){
      const h = Math.max(0, Number(height) || 0);
      if(h < 4.5) return "low";
      if(h <= 8.5) return "mid";
      return "high";
    }

    function residentialFrontageBand(frontage){
      if(frontage == null) return {label:"Unknown", detail:"Estimated frontage is unavailable, so the built-to-boundary frontage band cannot be selected."};
      if(frontage <= 7.5) return {label:"7.5 m or less", detail:"Table 9.3.1.8 frontage band. Boundary-wall controls can be mandatory or limited depending on the precinct and corner-lot status."};
      if(frontage <= 12.5) return {label:"Over 7.5 m to 12.5 m", detail:"Table 9.3.1.8 frontage band. Check the precinct column for whether a boundary wall is mandatory, optional or not permitted."};
      if(frontage <= 18) return {label:"Over 12.5 m to 18 m", detail:"Table 9.3.1.8 frontage band. Boundary-wall options depend on the adjoining lot frontage and the applicable precinct column."};
      return {label:"Over 18 m", detail:"Table 9.3.1.8 generally limits built-to-boundary walls in this frontage band; QDC reduced clearances may still need separate checking."};
    }

    function currentNextgenSideSetbackFor(height, frontage){
      const qdc = qdcSideRearSetbackFor(height, frontage);
      return {
        value: Math.max(1, qdc.value),
        basis: `Current Table 9.3.1.5 update: minimum 1 m or the QDC Table A2 sliding scale, measured to wall. ${qdc.basis}.`
      };
    }

    function currentNextgenRearSetbackFor(frontage, depth){
      const detached = depth != null && depth <= 25 ? 3 : 5;
      if(frontage != null && frontage <= 9.5){
        return {
          value:`3 m terrace; ${metresText(detached, 1)} detached/one-side boundary`,
          detail:"For terrace dwellings built to both side boundaries, the current update indicates 3 m, or QDC where adjoining/directly opposite a park. For detached or one-side boundary dwellings, use 5 m where lot depth is over 25 m and 3 m where depth is 25 m or less."
        };
      }
      return {
        value:metresText(detached, 1),
        detail:depth != null
          ? `Current Table 9.3.1.5 update for detached or one-side boundary dwellings; estimated lot depth is ${metresText(depth)}.`
          : "Current Table 9.3.1.5 update for detached or one-side boundary dwellings; depth is unavailable, so the 5 m depth-over-25 m outcome is shown."
      };
    }

    function baseMbrcRows({areaSqm,dimensions,wallHeight,contextLabel}){
      const frontage = dimensions?.frontage ?? dimensions?.width ?? null;
      const depth = dimensions?.depth ?? null;
      return [
        {
          boundary:"Lot metrics",
          value:`${metresText(frontage)} width / ${metresText(depth)} depth`,
          detail:`Area ${formatSetbackArea(areaSqm)}. Width/frontage and depth are estimated from the selected parcel geometry.`
        },
        {
          boundary:"Planning context",
          value:contextLabel || "Resolving",
          detail:`Wall height used for this calculation: ${metresText(wallHeight, 1)}.`
        }
      ];
    }

    function normalizeContextLabels(ctx){
      const labels = [];
      const add = v=>{
        const s=String(v||"").trim();
        if(s && !labels.some(x=>planKey(x)===planKey(s))) labels.push(s);
      };
      add(ctx?.zone);
      add(ctx?.precinct);
      (ctx?.labels||[]).forEach(add);
      return labels;
    }

    function classifyMbrcSetbackContext(ctx={}){
      const labels = normalizeContextLabels(ctx);
      const text = labels.join(" | ");
      const lower = text.toLowerCase();
      const key = planKey(text);
      const has = term => key.includes(planKey(term));
      const hasAny = terms => terms.some(has);
      const hasRuralResidential = has("Rural residential") || has("Rural living precinct");
      const hasRuralZone = !hasRuralResidential && (/\brural\s+zone\b/i.test(text) || planKey(ctx.zone||"")===RURAL_ONLY_KEY || planKey(ctx.zone||"").includes(RURAL_ZONE_KEY));
      const hasHamlet = has("Hamlet precinct");
      const hasCoastal = has("Coastal communities") || (has("Redcliffe") && (has("Kippa") || has("Interim residential")));
      const hasSuburban = has("Suburban neighbourhood") || (has("Township") && has("Residential precinct"));
      const hasNextGen = has("Next generation neighbourhood") || has("Next generation sub precinct") || has("Next generation sub-precinct");
      const hasUrban = has("Urban neighbourhood");
      const hasEmerging = has("Emerging community");
      const hasTransition = has("Transition precinct") || labels.some(label => planKey(label) === "transition");
      const hasMorayfield = has("Morayfield South");
      const hasCabooltureWest = has("Caboolture West");
      const hasDevelopableEmerging = has("developable lot") || has("Interim precinct");
      let route = "qdc";
      if(hasRuralResidential) route = "rural-residential";
      else if(hasRuralZone) route = "rural";
      else if(hasCabooltureWest && hasNextGen) route = "caboolture-west-nextgen";
      else if(hasUrban || (hasEmerging && hasMorayfield)) route = "urban";
      else if(hasNextGen || (hasEmerging && !hasDevelopableEmerging)) route = "nextgen";
      else if(hasCoastal) route = "coastal";
      else if(hasSuburban) route = "suburban";
      else if(hasEmerging && hasDevelopableEmerging) route = "emerging-developable";
      else if(has("General residential")) route = "general-residential";

      const labelFor = (...terms)=>{
        for(const label of labels){
          const lk=planKey(label);
          if(terms.some(term=>lk.includes(planKey(term)))) return label;
        }
        return "";
      };
      const zoneLabel =
        labelFor("Rural residential","Rural zone","General residential","Emerging community","Township") ||
        ctx.zone || "";
      const precinctLabel =
        labelFor("Coastal communities","Suburban neighbourhood","Next generation","Urban neighbourhood","Interim residential","Residential precinct","Hamlet precinct","Transition precinct","Rural living") ||
        (hasTransition ? "Transition precinct" : "") ||
        ctx.precinct || "";
      const contextLabel = [zoneLabel, precinctLabel].filter(Boolean).join(" - ") || (labels[0] || "No zoning/precinct layer resolved");
      return {route,labels,zoneLabel,precinctLabel,contextLabel,hasHamlet,hasCabooltureWest,hasMorayfield,hasDevelopableEmerging,hasEmerging,hasTransition};
    }

    function addQdcRearRow(rows, wallHeight, frontage, label="Rear"){
      const rear = qdcSideRearSetbackFor(wallHeight, frontage);
      rows.push({
        boundary:label,
        value:metresText(rear.value),
        detail:`Applies where the MBRC table says to refer to QDC. ${rear.basis}.`
      });
    }

    function residentialTableSetbacks(route, wallHeight, frontage){
      const band = mbrcWallBand(wallHeight);
      const tableMap = {
        coastal: {
          table:"Table 9.3.1.3",
          label:"General residential - Coastal communities / Redcliffe Kippa-Ring interim residential",
          primary: {low:6, mid:6, high:6},
          secondaryStreet: {low:4.5, mid:4.5, high:4.5},
          secondaryLane: {low:3, mid:3, high:3},
          side:0.5,
          sourceUrl:MBRC_DWELLING_HOUSE_CODE_URL
        },
        suburban: {
          table:"Table 9.3.1.4",
          label:"General residential - Suburban neighbourhood / Township residential",
          primary: {low:4.5, mid:4.5, high:4.5},
          secondaryStreet: {low:3, mid:3, high:3},
          secondaryLane: {low:3, mid:3, high:3},
          side:0.5,
          sourceUrl:MBRC_DWELLING_HOUSE_CODE_URL
        },
        nextgen: {
          table:"Table 9.3.1.5",
          label:"General residential - Next generation / Emerging community transition developed lot",
          primary: {low:3, mid:3, high:6},
          secondaryStreet: {low:2, mid:2, high:5},
          secondaryLane: {low:2, mid:2, high:3},
          side:"current-nextgen",
          rear:"current-nextgen",
          sourceUrl:MBRC_DWELLING_POLICY_CHANGES_URL
        },
        urban: {
          table:"Table 9.3.1.6",
          label:"General residential - Urban neighbourhood / Morayfield South urban area",
          primary: {low:1, mid:1, high:5},
          secondaryStreet: {low:1, mid:1, high:3},
          secondaryLane: {low:1, mid:1, high:2},
          side:0.5,
          sourceUrl:MBRC_DWELLING_HOUSE_CODE_URL
        },
        "caboolture-west-nextgen": {
          table:"Table 9.3.1.7",
          label:"Caboolture West urban living - Next generation sub-precinct",
          primary: {low:3, mid:3, high:6},
          secondaryStreet: {low:2, mid:2, high:5},
          secondaryLane: {low:2, mid:2, high:3},
          side:"current-nextgen",
          rear:"current-nextgen",
          sourceUrl:MBRC_DWELLING_POLICY_CHANGES_URL
        }
      };
      const data = tableMap[route] || tableMap.suburban;
      const carNote = route==="nextgen" || route==="caboolture-west-nextgen"
        ? "Covered parking is 5.4 m; the code note allows 4.5 m only where the verge/footpath and lot-width conditions are satisfied."
        : "Covered parking and visible domestic outbuildings generally need 5.4 m in the frontage columns, unless a stated code exception applies.";
      return {band,data,carNote};
    }

    function calculateMbrcSetbacks(feat=lastParcelInfo.feature, opts={}){
      const info = opts.info || lastParcelInfo || {};
      const wallHeight = setbackWallHeightFromInput(opts.wallHeight ?? $("mbrcSetbackWallHeight")?.value);
      const areaSqm = lotAreaForSetbacks(feat, info);
      const dimensions = estimateLotDimensionsForSetbacks(feat?.geometry, areaSqm);
      const frontage = dimensions?.frontage ?? dimensions?.width ?? null;
      const context = classifyMbrcSetbackContext(opts.context || lastMbrcSetbackContext || {});

      if(!feat && areaSqm == null){
        return {
          empty:true,
          notes:["Select a parcel to calculate MBRC setbacks."]
        };
      }

      const classLabel = areaSqm != null && areaSqm < 450 ? "Small lot" : "Standard lot";
      const rows = baseMbrcRows({areaSqm,dimensions,wallHeight,contextLabel:context.contextLabel});
      const notes = [
        "This is an indicative siting check for dwelling houses and associated Class 10a structures. Approved plans of development, development footprints, easements, overlays and referral relaxations can override or add requirements.",
        "Lot width/frontage is estimated from the selected parcel geometry, so confirm frontage against survey or title dimensions before relying on the result."
      ];

      if(context.route === "rural-residential"){
        const sideRear = ruralResidentialSideRearFor(wallHeight);
        rows.push(
          {boundary:"Road boundary",value:"6 m",detail:"Rural residential zone code setback for dwelling houses and domestic outbuildings."},
          {boundary:"Side and rear",value:metresText(sideRear.value),detail:`${sideRear.basis}.`},
          {boundary:"Water supply buffers",value:"400 m / 80 m where triggered",detail:"Lake Samsonvale and Lake Kurwongbah catchment provisions can add larger setbacks for dwellings, outbuildings and effluent disposal systems."}
        );
        notes.push("This provision does not apply where a development footprint exists for the lot; in that case development must occur within the approved footprint.");
        return {
          regime:"mbrc-rural-residential",
          classLabel:`${classLabel} - Rural residential`,
          areaSqm,dimensions,wallHeight,
          sourceLabel:"MBRC Rural residential zone code",
          sourceUrl:MBRC_RURAL_RESIDENTIAL_CODE_URL,
          rows,notes
        };
      }

      if(context.route === "rural"){
        const hamletSide = areaSqm != null && areaSqm <= 1000 ? 1.5 : 3;
        rows.push(
          {boundary:"Road boundary",value:"6 m",detail:"Rural zone setback to the road boundary."},
          {
            boundary:"Side",
            value:context.hasHamlet ? metresText(hamletSide, 1) : "4.5 m",
            detail:context.hasHamlet ? "Rural zone - Hamlet precinct: 1.5 m for lots up to 1,000 m2, otherwise 3 m." : "Rural zone other than Hamlet precinct."
          },
          {
            boundary:"Rear",
            value:context.hasHamlet ? "4 m" : "4.5 m",
            detail:context.hasHamlet ? "Rural zone - Hamlet precinct." : "Rural zone other than Hamlet precinct."
          }
        );
        return {
          regime:"mbrc-rural",
          classLabel:`${classLabel} - Rural zone`,
          areaSqm,dimensions,wallHeight,
          sourceLabel:context.hasHamlet ? "MBRC Domestic outbuildings information sheet - Rural Hamlet precinct" : "MBRC Rural zone code",
          sourceUrl:context.hasHamlet ? MBRC_DOMESTIC_OUTBUILDINGS_INFO_URL : MBRC_RURAL_ZONE_CODE_URL,
          rows,notes
        };
      }

      if(context.route === "emerging-developable"){
        rows.push(
          {boundary:"Road boundary",value:"6 m",detail:"Emerging community zone - Transition precinct (developable lot) and Interim precinct path from MBRC guidance."},
          {boundary:"Side",value:"4.5 m",detail:"Applies where the parcel is in the developable/interim emerging-community path."},
          {boundary:"Rear",value:"4.5 m",detail:"Applies where the parcel is in the developable/interim emerging-community path."}
        );
        notes.push("If the parcel is instead a developed lot in the Transition precinct, Table 9.3.1.5 or Table 9.3.1.6 may apply depending on Morayfield South.");
        return {
          regime:"mbrc-emerging-developable",
          classLabel:`${classLabel} - Emerging community`,
          areaSqm,dimensions,wallHeight,
          sourceLabel:"MBRC Domestic outbuildings information sheet - Emerging community",
          sourceUrl:MBRC_DOMESTIC_OUTBUILDINGS_INFO_URL,
          rows,notes
        };
      }

      if(context.route === "qdc"){
        const sideRear = qdcSideRearSetbackFor(wallHeight, frontage);
        const narrow = frontage != null && frontage <= 15;
        rows.push(
          {boundary:"Road frontage",value:"6 m base",detail:"QDC MP 1.2 road setbacks can also use adjoining dwelling setbacks, corner-lot rules and carport exceptions."},
          {boundary:"Side and rear",value:metresText(sideRear.value),detail:`For wall height ${metresText(wallHeight, 1)}. ${sideRear.basis}.`},
          {boundary:"Narrow lots",value:narrow ? "Table A2 applied" : "Not triggered",detail:narrow ? "Estimated frontage is 15 m or less, so the QDC narrow-lot side/rear table is used for heights up to 7.5 m." : "Estimated frontage is over 15 m, so the standard QDC side/rear height bands are used."}
        );
        notes.push("The MBRC zoning/precinct layer did not resolve for this parcel, so QDC MP 1.2 is shown as a fallback only. Confirm the MBRC zone/precinct before relying on this.");
        return {
          regime:"mbrc-qdc-fallback",
          classLabel:`${classLabel} - QDC fallback`,
          areaSqm,dimensions,wallHeight,
          sourceLabel:"Queensland Development Code MP 1.2",
          sourceUrl:QDC_MP12_URL,
          rows,notes
        };
      }

      const residentialRoute = context.route === "general-residential" || context.route === "qdc"
        ? "suburban"
        : context.route;
      const {band,data,carNote} = residentialTableSetbacks(residentialRoute, wallHeight, frontage);
      const widthBand = residentialFrontageBand(frontage);
      const depth = dimensions?.depth ?? null;
      rows.push(
        {boundary:"Primary frontage",value:metresText(data.primary[band], 1),detail:`${data.table}. Setback to wall for the ${band==="low"?"less than 4.5 m":band==="mid"?"4.5 m to 8.5 m":"greater than 8.5 m"} wall-height band.`},
        {boundary:"Secondary street",value:metresText(data.secondaryStreet[band], 1),detail:`${data.table}. Setback to wall. ${carNote}`},
        {boundary:"Secondary lane",value:metresText(data.secondaryLane[band], 1),detail:"Applies only where the frontage is to a lane. Covered parking frontage columns still need checking."}
      );
      if(data.side === "current-nextgen"){
        const side = currentNextgenSideSetbackFor(wallHeight, frontage);
        rows.push({
          boundary:"Side",
          value:metresText(side.value, 3),
          detail:`Non-built-to-boundary wall minimum. ${side.basis} OMP/eaves can project 0.5 m into this setback under the current update.`
        });
      }else{
        rows.push({boundary:"Side",value:metresText(data.side, 1),detail:"Non-built-to-boundary wall minimum in the MBRC dwelling house setback tables. Built-to-boundary walls are separately controlled by Table 9.3.1.8."});
      }
      if(data.rear === "current-nextgen"){
        const rear = currentNextgenRearSetbackFor(frontage, depth);
        rows.push({
          boundary:"Rear",
          value:rear.value,
          detail:rear.detail
        });
      }else{
        addQdcRearRow(rows, wallHeight, frontage, "Rear");
      }
      rows.push(
        {boundary:"Trafficable water body",value:"4.5 m",detail:`${data.table}. Applies to OMP, wall and covered car parking space where a trafficable water body boundary is present.`},
        {boundary:"Width trigger",value:widthBand.label,detail:widthBand.detail}
      );
      if(context.route === "general-residential" || context.route === "qdc"){
        notes.push("The zoning/precinct layer did not identify a more specific MBRC residential precinct, so the suburban/Township table is shown as a default display only. Confirm the actual precinct because coastal, next generation, urban and Caboolture West tables can differ.");
      }
      if(data.rear === "current-nextgen"){
        notes.push("For the current Next generation / Emerging developed-lot path, side setbacks use the 1 m or QDC sliding-scale rule and rear setbacks use lot depth/frontage and dwelling type. The tool cannot know whether a proposal is detached, one-side boundary or terrace unless that is shown on the plans.");
      }else{
        notes.push("For rear setbacks that refer to QDC, the QDC narrow-frontage table is applied when the estimated frontage is 15 m or less and wall height is up to 7.5 m.");
      }
      return {
        regime:`mbrc-${residentialRoute}`,
        classLabel:`${classLabel} - ${data.label}`,
        areaSqm,dimensions,wallHeight,
        sourceLabel:`MBRC Dwelling house code ${data.table}`,
        sourceUrl:data.sourceUrl,
        rows,notes,context
      };
    }

    function setbackInfoToHTML(info){
      if(!info || info.empty){
        const msg = info?.notes?.[0] || "Select a parcel.";
        return `<p class='setback-muted'>${htmlEsc(msg)}</p>`;
      }
      const source = info.sourceUrl
        ? `<a href="${htmlEsc(info.sourceUrl)}" target="_blank" rel="noopener">${htmlEsc(info.sourceLabel)}</a>`
        : htmlEsc(info.sourceLabel || "Setback source");
      const dimParts = [
        info.wallHeight != null ? `Wall height: ${metresText(info.wallHeight, 1)}` : null,
        info.dimensions?.frontage != null ? `Width/frontage: ${metresText(info.dimensions.frontage)}` : null,
        info.dimensions?.depth != null ? `Depth: ${metresText(info.dimensions.depth)}` : null
      ].filter(Boolean).join(". ");
      const dimText = dimParts ? `. ${dimParts}.` : "";
      const rows = (info.rows || []).map(row=>(
        `<tr><th>${htmlEsc(row.boundary)}</th><td><span class="setback-value">${htmlEsc(row.value)}</span><span class="setback-detail">${htmlEsc(row.detail)}</span></td></tr>`
      )).join("");
      const notes = (info.notes || []).length
        ? `<ul class="setback-notes">${info.notes.map(n=>`<li>${htmlEsc(n)}</li>`).join("")}</ul>`
        : "";
      return [
        `<p class="setback-summary">${htmlEsc(info.classLabel)} - ${htmlEsc(formatSetbackArea(info.areaSqm))}${htmlEsc(dimText)}</p>`,
        `<p class="setback-source">Source: ${source}</p>`,
        `<table class="setback-table"><tbody>${rows}</tbody></table>`,
        notes
      ].join("");
    }

    function updateMbrcSetbacksPanel(){
      const el = $("mbrcSetbacksContent");
      if(!el) return;
      el.innerHTML = setbackInfoToHTML(calculateMbrcSetbacks());
    }

    (function initMbrcSetbackHeightInput(){
      const input = $("mbrcSetbackWallHeight");
      if(!input) return;
      input.addEventListener("input", ()=>{
        try{ lastReportHTML = null; lastReportTitle = "Property Report"; }catch{}
        updateMbrcSetbacksPanel();
      });
    })();

    window.calculateMbrcSetbacks = calculateMbrcSetbacks;

    const bufferedAOIFor=(node,geom)=>{ try{ const gt=(node.geometryType||"").toLowerCase(); if(gt==="point"||gt==="multipoint"||gt==="polyline") return geometryEngine.buffer(geom,TOUCH_BUFFER_M,"meters"); }catch{} return geom; };
    async function countFeatures(node,geom){
      if(!node) return 0;
      const hasNativeQueries=(typeof node.queryFeatureCount==="function") || (typeof node.queryFeatures==="function");
      const nodeTitle=node.title||"";
      const nodePathText=nodePath(node);
      const wetlandLayer=isWetland(nodeTitle,nodePathText);
      const zoningLayer=isZoning(nodeTitle,nodePathText);
      const tryCount=async target=>{
        if(!target) return 0;
        const g=bufferedAOIFor(target,geom);
        try{
          if(typeof target.queryFeatureCount==="function"){
            const c=await target.queryFeatureCount({geometry:g,spatialRelationship:"intersects"});
            const num=Number(c)||0;
            if(num) return num;
          }
        }catch{}
        try{
          if(typeof target.queryFeatures==="function"){
            const q=await target.queryFeatures({geometry:g,spatialRelationship:"intersects",returnGeometry:false,outFields:["*"],num:1});
            if(q.features?.length) return q.features.length;
          }
        }catch{}
        return 0;
      };
      let cnt=await tryCount(node);
      if(cnt>0) return cnt;
      if(hasNativeQueries && !wetlandLayer && !zoningLayer) return cnt;
      const fl=await featureLayerFor(node);
      if(!fl) return cnt;
      return await tryCount(fl);
    }
    let reportInProgress = false;
    let parcelFocusJobId = 0;

    async function hideUnusedOverlaysFor(geom, shouldContinue=()=>true){
      const nodes=[]; walkAny(view.map,(n)=>{ if(n && (n.type==="feature"||n.type==="sublayer") && (typeof n.queryFeatures==="function" || typeof n.queryFeatureCount==="function")) nodes.push(n); });
      for(const n of nodes){
        if(!shouldContinue()) return;
        const t=n.title||n.id||"", id=n.id||"", tg=n.portalItem?.tags||[], p=nodePath(n);
        if(keepMBRCAddressLayerHidden(n)) continue;
        if(keepMBRCDevelopmentApplicationLayerHidden(n)) continue;
        if(isSppBushfireLayer(n) || isMbrcBushfireLayer(n)){
          try{ n.listMode="show"; }catch{}
          continue;
        }
        if(isDNT(t,id,tg)) continue;
        if(isUtility(t,id,tg,p)) continue;
        if(isWaterOrSewer(p)) continue;
        try{ await n.load(); const cnt=await countFeatures(n,geom); if(!shouldContinue()) return; if("listMode"in n) n.listMode=cnt>0?"show":"hide"; }catch{}
      }
      if(!shouldContinue()) return;
      try{ layerList.refresh(); }catch{}
    }

    function underDNTChain(node){
      let cur=node;
      while(cur){
        const t=cur.title||"", id=cur.id||"", tg=cur.portalItem?.tags||[];
        if(isDNT(t,id,tg)) return true;
        cur=cur.parent;
      }
      return false;
    }

        const sideOverlayIndex = new Map();
    function isNodeVisible(node){
      try{
        if(node && "visible" in node) return !!node.visible;
      }catch{}
      return false;
    }
    function setOverlayVisibility(node, on){ if(keepPropertyBoundaryVisible(node)) return;
      if(!node || keepMBRCAddressLayerHidden(node) || keepMBRCDevelopmentApplicationLayerHidden(node)) return;
        if(keepDuplicateBushfireHidden(node)) return;
      try{ node.visible = !!on; }catch{}
      if(on){
        try{ node.listMode = "show"; }catch{}
      }
      let p = node.parent;
      while(p){
        if("visible" in p){ try{ p.visible = true; }catch{} }
        p = p.parent;
      }
    }
    function updateOverlayToggleButton(btn, node){
      if(!btn) return;
      const on = isNodeVisible(node);
      btn.textContent = on ? "Hide" : "Show";
      btn.setAttribute("aria-pressed", String(on));
      btn.setAttribute("title", on ? "Hide overlay" : "Show overlay");
    }
    (function initSideOverlayToggle(){
      const ul = $("sumOverlays");
      if(!ul) return;
      ul.addEventListener("click", (evt)=>{
        const btn = evt.target.closest(".ov-toggle");
        if(!btn) return;
        evt.preventDefault();
        const key = btn.getAttribute("data-ov-key");
        if(!key) return;
        const node = sideOverlayIndex.get(key);
        if(!node) return;
        const next = !isNodeVisible(node);
        setOverlayVisibility(node, next);
        updateOverlayToggleButton(btn, node);
        try{ layerList.refresh(); }catch{}
      });
    })();

async function updateSideOverlaySummary(geom){
      const ul = $("sumOverlays");
      if (!ul) return;
      ul.innerHTML = "<li><i>Scanning…</i></li>";

      sideOverlayIndex.clear();
      let itemIdx = 0;
      const items = [];
      const nodes = flattenFeatureNodes().filter(n =>
        !keepDuplicateBushfireHidden(n)
        && !underDNTChain(n)
        && !isMBRCAddressLayer(n)
        && !isMBRCDevelopmentApplicationLayer(n)
        && !isMbrcBushfireLayer(n)
      );
      ensureSppBushfireLayer();
      const persistentBushfireNodes=[sppBushfireLayer,ensureMbrcBushfireLayer()].filter(Boolean);
      for(const n of persistentBushfireNodes){
        const isLocal=isMbrcBushfireLayer(n);
        let detail=isLocal ? "(local mapping)" : "(state mapping)";
        let keyHTML="";
        if(isLocal){
          try{
            await n.load();
            const cnt=await countFeatures(n,geom);
            detail=cnt>0 ? `(${cnt})` : "(no parcel intersection)";
            if(cnt>0){
              const {items:keys}=await legendFromRendererUsingFeatures(n,geom);
              keyHTML=keys.length
                ? `<div class="leg" style="margin-top:4px">${keys.map(k=>`<div class="row">${k.swatchHTML}${htmlEsc(k.label)}</div>`).join("")}</div>`
                : "";
            }
          }catch{}
        }
        const key=`ov-${itemIdx++}`;
        sideOverlayIndex.set(key,n);
        const isVisible=isNodeVisible(n);
        const toggleHTML=`<button type="button" class="ov-toggle" data-ov-key="${key}" aria-pressed="${isVisible}" title="${isVisible ? "Hide overlay" : "Show overlay"}">${isVisible ? "Hide" : "Show"}</button>`;
        items.push(`<li><div class="ov-title">${htmlEsc(n.title)} <span style="color:#777">${detail}</span>${toggleHTML}</div>${keyHTML}</li>`);
      }
      let precinctContext = "";
      let zoneContext = "";

      for (const n of nodes){
        try{
          const t = n.title || "", id = n.id || "", tg = n.portalItem?.tags || [];
          const p = nodePath(n);
          if (isUtility(t,id,tg,p) || isWaterOrSewer(p)) continue;
          if (!isPrecinct(t,p)) continue;
          await n.load();
          const cnt = await countFeatures(n, geom);
          if (cnt <= 0) continue;
          const { items: keys } = await legendFromRendererUsingFeatures(n, geom);
          for (const k of keys){
            const labelKey = planKey(k.label);
            if (labelKey.includes(NEXTGEN_PRECINCT_KEY) || labelKey.includes(NEXTGEN_NEIGHBOURHOOD_KEY)){
              precinctContext = "Next generation neighbourhood precinct";
              break;
            }
            if (labelKey.includes(SUBURBAN_PRECINCT_KEY) || labelKey.includes(SUBURBAN_NEIGHBOURHOOD_KEY)){
              precinctContext = "Suburban neighbourhood precinct";
              break;
            }
            if (labelKey.includes(URBAN_PRECINCT_KEY) || labelKey.includes(URBAN_NEIGHBOURHOOD_KEY)){
              precinctContext = "Urban neighbourhood precinct";
              break;
            }
          }
          if(!precinctContext){
            try{
              const q=await n.queryFeatures({geometry:geom,spatialRelationship:"intersects",returnGeometry:false,outFields:["*"],num:1});
              const label=guessPrecinctLabelFromAttrs(q.features?.[0]?.attributes);
              const labelKey=planKey(label);
              if(labelKey.includes(NEXTGEN_PRECINCT_KEY) || labelKey.includes(NEXTGEN_NEIGHBOURHOOD_KEY)) precinctContext = "Next generation neighbourhood precinct";
              else if(labelKey.includes(SUBURBAN_PRECINCT_KEY) || labelKey.includes(SUBURBAN_NEIGHBOURHOOD_KEY)) precinctContext = "Suburban neighbourhood precinct";
              else if(labelKey.includes(URBAN_PRECINCT_KEY) || labelKey.includes(URBAN_NEIGHBOURHOOD_KEY)) precinctContext = "Urban neighbourhood precinct";
            }catch{}
          }
          if(!precinctContext){
            const titleKey = planKey(t);
            if(titleKey.includes(NEXTGEN_PRECINCT_KEY) || titleKey.includes(NEXTGEN_NEIGHBOURHOOD_KEY)) precinctContext = "Next generation neighbourhood precinct";
            else if(titleKey.includes(SUBURBAN_PRECINCT_KEY) || titleKey.includes(SUBURBAN_NEIGHBOURHOOD_KEY)) precinctContext = "Suburban neighbourhood precinct";
            else if(titleKey.includes(URBAN_PRECINCT_KEY) || titleKey.includes(URBAN_NEIGHBOURHOOD_KEY)) precinctContext = "Urban neighbourhood precinct";
          }
          if(precinctContext) break;
        }catch{}
      }

      for (const n of nodes){
        try{
          const t = n.title || "", id = n.id || "", tg = n.portalItem?.tags || [];
          const p = nodePath(n);
          if (isUtility(t,id,tg,p) || isWaterOrSewer(p)) continue;
          if (!isZoning(t,p)) continue;
          await n.load();
          const cnt = await countFeatures(n, geom);
          const { items: keys } = await legendFromRendererUsingFeatures(n, geom);
          for (const k of keys){
            const labelKey = planKey(k.label);
            if (labelKey.includes(RURAL_RESIDENTIAL_KEY)){
              zoneContext = "Rural residential zone code";
              break;
            }
            if (!labelKey.includes(RURAL_RESIDENTIAL_KEY) && (labelKey.includes(RURAL_ZONE_KEY) || labelKey.includes(RURAL_ZONE_NAME_KEY) || labelKey === RURAL_ONLY_KEY)){
              zoneContext = "Rural zone code";
              break;
            }
          }
          if(!zoneContext){
            const pickFromFeature = async (layer)=> {
              try{
                const q = await layer.queryFeatures({
                  geometry: geom,
                  spatialRelationship: "intersects",
                  returnGeometry: false,
                  outFields: ["*"],
                  num: 1
                });
                const attrs = q.features?.[0]?.attributes;
                return pickZoneLabel(attrs) || guessLabelFromAttrs(attrs);
              }catch{ return null; }
            };
            let label = await pickFromFeature(n);
            if(!label){
              const fl = await featureLayerFor(n);
              if(fl) label = await pickFromFeature(fl);
            }
            const labelKey = planKey(label);
            if(labelKey.includes(RURAL_RESIDENTIAL_KEY)) zoneContext = "Rural residential zone code";
            else if(!labelKey.includes(RURAL_RESIDENTIAL_KEY) && (labelKey.includes(RURAL_ZONE_KEY) || labelKey.includes(RURAL_ZONE_NAME_KEY) || labelKey === RURAL_ONLY_KEY)) zoneContext = "Rural zone code";
          }
          if(!zoneContext){
            const titleKey = planKey(t);
            if(titleKey.includes(RURAL_RESIDENTIAL_KEY)) zoneContext = "Rural residential zone code";
            else if(!titleKey.includes(RURAL_RESIDENTIAL_KEY) && (titleKey.includes(RURAL_ZONE_KEY) || titleKey.includes(RURAL_ZONE_NAME_KEY) || titleKey === RURAL_ONLY_KEY)) zoneContext = "Rural zone code";
          }
          if(zoneContext) break;
        }catch{}
      }

      for (const n of nodes){
        try{
          const t = n.title || "", id = n.id || "", tg = n.portalItem?.tags || [];
          const p = nodePath(n);
          if (isUtility(t,id,tg,p) || isWaterOrSewer(p)) continue;

          await n.load();

          const cnt = await countFeatures(n, geom);
          if (cnt <= 0) continue;

          const { items: keys } = await legendFromRendererUsingFeatures(n, geom);
          const keyHTML = keys.length
            ? `<div class="leg" style="margin-top:4px">${keys.map(k =>
                `<div class="row">${k.swatchHTML}${htmlEsc(k.label)}</div>`
              ).join("")}</div>`
            : "";

          const title = htmlEsc(t || "Layer");
          const contextText = [zoneContext, precinctContext, p].filter(Boolean).join(" ");
          const schemeLink = findPlanningSchemeLink(t, keys.map(k=>k.label), contextText);
          const schemeHTML = schemeLink ? `<a href="${schemeLink}" target="_blank" rel="noopener" style="font-size:12px;text-decoration:none;margin-left:6px">Planning scheme</a>` : "";
          const key = `ov-${itemIdx++}`;
          sideOverlayIndex.set(key, n);
          const isVisible = isNodeVisible(n);
          const toggleHTML = `<button type="button" class="ov-toggle" data-ov-key="${key}" aria-pressed="${isVisible}" title="${isVisible ? "Hide overlay" : "Show overlay"}">${isVisible ? "Hide" : "Show"}</button>`;
          items.push(
            `<li>
               <div class="ov-title">${title} <span style="color:#777">(${cnt})</span>${schemeHTML}${toggleHTML}</div>
               ${keyHTML}
             </li>`
          );
        }catch{}
      }

      ul.innerHTML = items.length
        ? items.join("")
        : "<li><i>No overlays intersect this parcel.</i></li>";

      if(zoneContext || precinctContext){
        lastMbrcSetbackContext = {
          ...lastMbrcSetbackContext,
          zone: zoneContext || lastMbrcSetbackContext.zone,
          precinct: precinctContext || lastMbrcSetbackContext.precinct,
          source: "summary"
        };
        updateMbrcSetbacksPanel();
      }
    }

    async function labelsFromLayerForSetbacks(layerNode, geom){
      const labels = [];
      const add = value=>{
        const s=String(value||"").trim();
        if(s && !labels.some(x=>planKey(x)===planKey(s))) labels.push(s);
      };
      try{
        const p=nodePath(layerNode);
        if(isPrecinct(layerNode.title||"", p) || /precinct|sub-precinct|neighbourhood|local plan/i.test(p)){
          try{
            const {items:keys}=await legendFromRendererUsingFeatures(layerNode, geom);
            keys.forEach(k=>add(k.label));
          }catch{}
          const pull = async target=>{
            if(typeof target?.queryFeatures!=="function") return;
            try{
              const q=await target.queryFeatures({geometry:geom,spatialRelationship:"intersects",returnGeometry:false,outFields:["*"],maxRecordCountFactor:3});
              (q.features||[]).forEach(f=>{
                add(guessPrecinctLabelFromAttrs(f.attributes));
                add(guessLabelFromAttrs(f.attributes));
              });
            }catch{}
          };
          await pull(layerNode);
          const fl=await featureLayerFor(layerNode);
          if(fl) await pull(fl);
        }
        if(isZoning(layerNode.title||"", p) || /zoning|zone/i.test(p)){
          try{
            const {items:keys}=await legendFromRendererUsingFeatures(layerNode, geom);
            keys.forEach(k=>add(k.label));
          }catch{}
          const pull = async target=>{
            if(typeof target?.queryFeatures!=="function") return;
            try{
              const q=await target.queryFeatures({geometry:geom,spatialRelationship:"intersects",returnGeometry:false,outFields:["*"],maxRecordCountFactor:3});
              (q.features||[]).forEach(f=>{
                add(pickZoneLabel(f.attributes));
                for(const field of ["LVL1_ZONE","ZONE_PREC","LP","LP_PREC"]) add(f.attributes?.[field]);
                add(guessLabelFromAttrs(f.attributes));
              });
            }catch{}
          };
          await pull(layerNode);
          const fl=await featureLayerFor(layerNode);
          if(fl) await pull(fl);
        }
      }catch{}
      return labels;
    }

    async function resolveMbrcSetbackContext(geom){
      const labels = [];
      const add = value=>{
        const s=String(value||"").trim();
        if(s && !labels.some(x=>planKey(x)===planKey(s))) labels.push(s);
      };
      if(!geom) return {zone:null,precinct:null,labels,source:"none"};
      const nodes = flattenFeatureNodes().filter(n => !keepDuplicateBushfireHidden(n) && !underDNTChain(n));
      const candidates = nodes.filter(n=>{
        if(keepDuplicateBushfireHidden(n)) return false;
        try{
          const t=n.title||"", p=nodePath(n), id=n.id||"", tg=n.portalItem?.tags||[];
          if(isUtility(t,id,tg,p) || isWaterOrSewer(p)) return false;
          return isZoning(t,p) || isPrecinct(t,p) || /local plan|sub-precinct|neighbourhood|rural|residential|emerging|township|caboolture|redcliffe|morayfield/i.test(`${t} ${p}`);
        }catch{
          return false;
        }
      });
      for(const n of candidates){
        try{
          if(isSppBushfireLayer(n)) continue;
          await n.load();
          const cnt = await countFeatures(n, geom);
          if(cnt <= 0 && !isZoning(n.title||"", nodePath(n)) && !isPrecinct(n.title||"", nodePath(n))) continue;
          const layerLabels = await labelsFromLayerForSetbacks(n, geom);
          layerLabels.forEach(add);
        }catch{}
      }
      const classified = classifyMbrcSetbackContext({labels,source:"resolved"});
      return {
        zone: classified.zoneLabel || null,
        precinct: classified.precinctLabel || null,
        labels,
        source: "resolved"
      };
    }

    async function focusOnParcelFeature(feat,{shouldZoom=false,hintAddress=null}={}){
      if(!feat || !feat.geometry) return;
      await mapStartupReady;
      const focusJob = ++parcelFocusJobId;
      const geom = normalizeToWebMercator(projectToViewSR(feat.geometry));
      feat.geometry = geom;
      lastMbrcSetbackContext={zone:null,precinct:null,labels:[],source:"pending"};
      updateBadgesFromFeature(feat);
      selLayer.removeAll();
      if(geom.type==="point" || geom.type==="multipoint"){
        selLayer.add(new Graphic({geometry:geom,symbol:{type:"simple-marker",style:"circle",size:10,color:[32,84,212,0.2],outline:{color:"#2054d4",width:2}}}));
      }else{
        outlineSelection(geom);
      }
      if(shouldZoom){
        try{
          if(geom.type==="point" || geom.type==="multipoint"){
            await view.goTo({target:geom, zoom:18});
          }else{
            const ext = geom.extent || framedExtent(geom);
            if(ext){
              await view.goTo({target:ext.expand(1.2), animate:true});
            }else if(geom.centroid){
              await view.goTo({target:geom.centroid, zoom:18});
            }else{
              await view.goTo({target:geom, zoom:18});
            }
          }
        }catch(err){
          console.warn("goTo failed", err);
        }
      }

      const overlayList = $("sumOverlays");
      if(overlayList) overlayList.innerHTML = "<li><i>Scanning...</i></li>";

      setTimeout(()=>{
        const stillCurrent = ()=> focusJob === parcelFocusJobId && !reportInProgress;

        (async()=>{
          try{
            const addr=await resolveBestAddress(geom, feat, hintAddress);
            if(focusJob !== parcelFocusJobId) return;
            lastParcelInfo.addressText=addr||lastParcelInfo.addressText||"Address unavailable";
            updateSummaryPanel();
          }catch{}
        })();

        (async()=>{
          try{
            if(!stillCurrent()) return;
            const setbackContext = await resolveMbrcSetbackContext(geom);
            if(!stillCurrent()) return;
            lastMbrcSetbackContext = setbackContext;
            updateMbrcSetbacksPanel();
          }catch{}
        })();

        (async()=>{
          try{
            if(!stillCurrent()) return;
            await hideUnusedOverlaysFor(geom, stillCurrent);
            if(!stillCurrent()) return;
            await updateSideOverlaySummary(geom);
          }catch{}
        })();
      }, 80);
    }

    async function selectParcelAtPoint(mapPoint,{hintAddress=null,searchResult=null}={}){
      try{
        showLoading(true);
        await mapStartupReady;
        const searchedFeature=searchResult?.feature;
        const parcel=searchedFeature?.geometry?.type==="polygon"
          ? searchedFeature
          : await findParcelAtPoint(mapPoint);
        if(!parcel){ selLayer.removeAll(); return; }
        await focusOnParcelFeature(parcel,{shouldZoom:true,hintAddress,hintPoint:mapPoint});
      } finally { showLoading(false); }
    }
    view.on("click", async ev=>{
      if(isLiveMeasurementActive(view)) return;
      if(await showUtilityInfoPopup(view,ev,{enabled:utilitiesToggleState,utilityNodes:getUtilityNodes})) return;
      await selectParcelAtPoint(ev.mapPoint);
    });

    /* ---------------- Legend helpers ---------------- */
    async function swatchHTML(symbol){
      try{
        const el=await symbolUtils.renderPreviewHTML(symbol,{size:[SWATCH_PX-2,SWATCH_PX-2]});
        if(el.tagName?.toLowerCase()==="canvas"){ return `<span class="swbox"><img alt="" src="${el.toDataURL("image/png")}"></span>`; }
        try{ el.setAttribute("width","100%"); el.setAttribute("height","100%"); }catch{}
        return `<span class="swbox">${el.outerHTML}</span>`;
      }catch{ return `<span class="swbox" style="background:#cfcfcf"></span>`; }
    }
    const guessLabelFromAttrs = attrs => {
      if (!attrs) return null;
      const patt = [/zone.*(name|type|desc|label|category|code)?/i, /(planning|scheme).*zone/i, /(zone|category|type|class|desc|label)/i];
      for (const r of patt) {
        const k = Object.keys(attrs).find(x => r.test(x));
        if (k) {
          const v = String(attrs[k] ?? "").trim();
          if (v) return v;
        }
      }
      return null;
    };
    const guessPrecinctLabelFromAttrs = attrs => {
      if(!attrs) return null;
      const patt=[/precinct/i,/neighbourhood/i];
      for(const r of patt){
        const k=Object.keys(attrs).find(x=>r.test(x));
        if(k){
          const v=String(attrs[k] ?? "").trim();
          if(v) return v;
        }
      }
      return null;
    };
    function getUVInfo(renderer,attrs){
      if(!renderer||!attrs) return null;
      const fields=[renderer.field,renderer.field2,renderer.field3].filter(Boolean);
      const delim=renderer.fieldDelimiter??", ";
      if(!fields.length) return null;
      const parts=fields.map(f=>attrs[f]); const key=parts.join(delim);
      const infos=renderer.uniqueValueInfos||[];
      let info=infos.find(u=>String(u.value)===String(key));
      if(!info) info=infos.find(u=>Array.isArray(u.values)&&u.values.some(v=>String(v)===String(key)));
      if(!info && fields.length===1){
        info=infos.find(u=>String(u.value)===String(attrs[fields[0]]))||
              infos.find(u=>Array.isArray(u.values)&&u.values.some(v=>String(v)===String(attrs[fields[0]])));
      }
      return info||null;
    }
    const ZONE_KEYS=["ZONE_CODE","ZONE","ZONE_NAME","ZONING","ZONE_LABEL","ZONE_DESC","ZONE_TYPE","ZONE_CATEGORY","PLANNING_ZONE","LVL1_ZONE","ZONE_PREC","LP_PREC","LP"];
    function pickZoneLabel(attrs){
      if(!attrs) return null;
      const code=String(attrs.ZONE_CODE ?? attrs.ZONE ?? "").trim();
      const name=String(attrs.ZONE_NAME ?? attrs.ZONING ?? "").trim();
      if(code && name) return `${code} – ${name}`;
      for(const k of ZONE_KEYS){ const v=attrs[k]; if(v!=null && String(v).trim()) return String(v).trim(); }
      return null;
    }
    async function legendFromRendererUsingFeatures(layerNode,lotGeom,{exact=false,features=null}={}){
      const gt=(layerNode.geometryType||"").toLowerCase();
      const isZone=isMbrcZoningReportLayer(layerNode);
      const isNeighbourhood=isMbrcNeighbourhoodReportLayer(layerNode);
      const g=(!exact && (gt==="point"||gt==="multipoint"||gt==="polyline")) ? geometryEngine.buffer(lotGeom,TOUCH_BUFFER_M,"meters") : lotGeom;

      const queryOpts={geometry:g,spatialRelationship:"intersects",returnGeometry:true,outFields:["*"],maxRecordCountFactor:6};
      const fetchFeatures=async target=>{
        if(typeof target?.queryFeatures!=="function") return [];
        try{
          const q=await target.queryFeatures(queryOpts);
          return q.features||[];
        }catch{
          return [];
        }
      };
      let legendSource=layerNode;
      let feats=Array.isArray(features)?features:[];
      if(!Array.isArray(features)){
        if(exact) feats=(await queryStrictOverlayFeatureHits(layerNode,lotGeom)).features;
        else feats=await fetchFeatures(legendSource);
        if(!feats.length && !exact){
          const fl=await featureLayerFor(layerNode);
          if(fl){
            legendSource=fl;
            feats=await fetchFeatures(fl);
          }
        }
      }
      if(!feats.length) return {items:[]};
      if(isZone) feats=selectDominantPolygonLegendFeatures(feats,lotGeom,geometryEngine,feature=>pickZoneLabel(feature.attributes,layerNode));

      const itemMap=new Map();
      for(const f of feats){
        const gph=new Graphic({geometry:f.geometry,attributes:f.attributes,layer:legendSource});
        let sym=null;
        try{ sym=await symbolUtils.getDisplayedSymbol(gph,view); }catch{}
        if(!sym){
          const r=legendSource.renderer || layerNode.renderer; sym = r?.symbol || r?.defaultSymbol || f.symbol || null;
        }
        if(!sym) continue;

        let label=isZone?pickZoneLabel(f.attributes):(isNeighbourhood?guessPrecinctLabelFromAttrs(f.attributes):null);
        if(!label){
          const r=legendSource.renderer || layerNode.renderer;
          if(r?.type==="unique-value"){
            const info=getUVInfo(r,f.attributes);
            if(info) label=info.label ?? String(info.value ?? (info.values||[]).join(", "));
          }else if(r?.type==="class-breaks" && r.field){
            const v=Number(f.attributes?.[r.field]);
            if(!Number.isNaN(v)){
              const info=(r.classBreakInfos||[]).find(b=>{
                const min=(b.minValue==null?-Infinity:b.minValue), max=(b.maxValue==null?Infinity:b.maxValue);
                return v>=min && v<=max;
              });
              label=info?.label ?? (info ? `${info.minValue ?? ""} – ${info.maxValue ?? ""}` : null);
            }
          }
          if(!label) label=r?.label || layerNode.title || guessLabelFromAttrs(f.attributes) || "Class";
        }
        const sw=await swatchHTML(sym);
        if(!itemMap.has(label)) itemMap.set(label,{label,swatchHTML:sw});
      }
      return {items:[...itemMap.values()]};
    }

    async function legendFromRendererAllItems(layerNode){

      const r=layerNode?.renderer;

      if(!r) return {items:[]};

      const itemMap=new Map();

      const pushItem=async(label,symbol)=>{
        if(!label || itemMap.has(label)) return;
        if(!symbol) return;
        const sw=await swatchHTML(symbol);
        itemMap.set(label,{label,swatchHTML:sw});
      };

      if(r.type==="unique-value"){
        const infos=[
          ...(r.uniqueValueInfos||[]),
          ...((r.uniqueValueGroups||[]).flatMap(g=>g.uniqueValueInfos||[]))
        ];
        for(const info of infos){
          const label=String(info.label ?? info.value ?? (Array.isArray(info.values)? info.values.join(", "): "Class"));
          await pushItem(label, info.symbol || r.defaultSymbol || r.symbol);
        }
        if(!itemMap.size){
          await pushItem(r.label || layerNode.title || "Layer", r.defaultSymbol || r.symbol);
        }
      }else if(r.type==="class-breaks"){
        for(const info of (r.classBreakInfos||[])){
          const label=String(info.label ?? `${info.minValue ?? ""} - ${info.maxValue ?? ""}`);
          await pushItem(label, info.symbol || r.defaultSymbol || r.symbol);
        }
        if(!itemMap.size){
          await pushItem(r.label || layerNode.title || "Layer", r.defaultSymbol || r.symbol);
        }
      }else{
        await pushItem(r.label || layerNode.title || "Layer", r.symbol || r.defaultSymbol);
      }

      return {items:[...itemMap.values()]};

    }


    /* ---------------- Report build ---------------- */
    function saveVisibility(root){ const map=new Map(); walkAny(root,(n)=>{ if("visible"in n){ map.set(nodePath(n),{vis:!!n.visible,op:n.opacity,min:n.minScale,max:n.maxScale,blend:n.blendMode,labels:n.labelsVisible}); } }); return map; }
    function restoreVisibility(root,snap){ walkAny(root,(n)=>{ if("visible"in n){ const k=nodePath(n); if(snap.has(k)){ const s=snap.get(k); try{n.visible=s.vis;}catch{} if("opacity"in n && s.op!==undefined){ try{n.opacity=s.op;}catch{} } if("blendMode"in n && s.blend!==undefined){ try{n.blendMode=s.blend;}catch{} } if("labelsVisible" in n && s.labels!==undefined){ try{n.labelsVisible=s.labels;}catch{} } try{n.minScale=s.min;n.maxScale=s.max;}catch{} } } }); }
    function isFFDIDisplayNode(node){
      return isFFDI(node?.title || "", nodePath(node));
    }
    function isSppBushfireLayer(node){
      const url=String(node?.url||"").replace(/\/+$/g,"").toLowerCase();
      return node===sppBushfireLayer
        || node?.parent===sppBushfireLayer
        || url===QUEENSLAND_STATE_BUSHFIRE_LAYER_URL.toLowerCase();
    }
    function isMbrcBushfireLayer(node){
      const url=String(node?.url||"").replace(/\/+$/g,"").toLowerCase();
      return node===mbrcBushfireLayer
        || node?.parent===mbrcBushfireLayer
        || url===MBRC_BUSHFIRE_LAYER_URL.toLowerCase();
    }
    function keepDuplicateBushfireHidden(node){
      if(!node || isSppBushfireLayer(node) || isMbrcBushfireLayer(node)) return false;
      const t=node.title||"", p=nodePath(node);
      if(!isBushfire(t,p)) return false;
      if("visible" in node){ try{ node.visible=false; }catch(e){} }
      if("listMode" in node){ try{ node.listMode="hide"; }catch(e){} }
      return true;
    }
    function ensureSppBushfireLayer(){
      try{
        const map=view?.map||webmap;
        if(!map?.layers) return;
        let has=false;
        try{ has=typeof map.layers.includes==="function" ? map.layers.includes(sppBushfireLayer) : false; }catch{}
        if(!has){
          const planningGroup=organizePlanningSchemeLayers(map,GroupLayer);
          (planningGroup||map).add(sppBushfireLayer);
        }
        try{ map.reorder(sppBushfireLayer, Math.max(0, map.layers.length-1)); }catch{}
        try{ if(typeof map.layers.includes==="function" && map.layers.includes(selLayer)) map.reorder(selLayer, Math.max(0, map.layers.length-1)); }catch{}
      }catch{}
    }
    function ensureMbrcBushfireLayer(){
      try{
        const map=view?.map||webmap;
        if(!map?.layers) return mbrcBushfireLayer;
        const targetUrl=MBRC_BUSHFIRE_LAYER_URL.toLowerCase();
        let existing=null;
        walkAny(map,node=>{
          const url=String(node?.url||"").replace(/\/+$/g,"").toLowerCase();
          if(!existing && url===targetUrl) existing=node;
        });
        if(existing) mbrcBushfireLayer=existing;
        else{
          const planningGroup=organizePlanningSchemeLayers(map,GroupLayer);
          (planningGroup||map).add(mbrcBushfireLayer);
        }
        try{ mbrcBushfireLayer.title="Bushfire - Moreton Bay Local Planning Scheme"; }catch{}
        try{ mbrcBushfireLayer.listMode="show"; }catch{}
        try{ mbrcBushfireLayer.minScale=0; mbrcBushfireLayer.maxScale=0; }catch{}
        return mbrcBushfireLayer;
      }catch{
        return mbrcBushfireLayer;
      }
    }
    function collectLocalBushfireDisplayNodes(){
      return [ensureMbrcBushfireLayer()].filter(Boolean);
    }
    function collectStateBushfireDisplayNodes(){
      return [ensureQueenslandStateBushfireLayer(view?.map||webmap,FeatureLayer)].filter(Boolean);
    }
    function collectLocalNoiseDisplayNodes(){
      return collectLocalTransportNoiseCorridorDisplayNodes(view?.map||webmap);
    }
    function collectStateNoiseDisplayNodes(){
      return collectStateTransportNoiseCorridorDisplayNodes(view?.map||webmap);
    }
    async function awaitRenderFor(nodes){
      const owningLayer=node=>{let c=node; while(c && c.type==="sublayer") c=c.parent; return c && c.type!=="sublayer" ? c : null;};
      const layers=[...new Set(nodes.map(n=>owningLayer(n)).filter(Boolean))];
      const views=[]; for(const L of layers){ try{views.push(await view.whenLayerView(L));}catch{} }
      if(views.length){ try{await reactiveUtils.whenOnce(()=>views.every(v=>v.updating===false));}catch{} }
      await waitViewIdle(240);
    }
    async function countFeaturesSum(nodes,geom){ let t=0; for(const n of nodes){ t+=await countFeatures(n,geom); } return t; }
    function reportScaleText(){
      return reportMapScaleText(getReportMapScale(view));
    }
    function withReportScale(shot){
      if(shot){
        shot.reportScale=getReportMapScale(view);
        shot.scaleText=reportScaleText();
      }
      return shot;
    }
    function showSelectedLotForReport(){
      const geometry=lastParcelInfo?.feature?.geometry;
      try{
        if(geometry && !selLayer.graphics?.length) outlineSelection(geometry);
      }catch{}
      try{ selLayer.visible=true; }catch{}
      try{
        const layers=view?.map?.layers;
        if(layers && typeof layers.includes==="function" && layers.includes(selLayer)){
          view.map.reorder(selLayer,Math.max(0,layers.length-1));
        }
      }catch{}
    }
    async function takeReportScreenshot(options){
      showSelectedLotForReport();
      await prepareNativeParcelReferences(view, waitViewIdle);
      await suppressLoadedQSpatialAddressLayer(view.map);
      await waitViewIdle(120);
      const shot = await view.takeScreenshot(options);
      return withReportScale(shot);
    }
    function reportScaleHTML(shot){
      const text = shot?.scaleText || "";
      return text ? `<div class="map-scale">${htmlEsc(text)}</div>` : "";
    }


    async function screenshotFor(nodes,title,lotGeom,legendOnLot=false,{forceAllVisible=false,legendUseExtent=false,legendAllRendererItems=false,legendIncludeHiddenNodes=false,legendStrictLotIntersection=false}={}){
      if(!nodes?.length || !lotGeom) return null;

      const present=forceAllVisible ? [...nodes] : [];
      if(!forceAllVisible){ for(const n of nodes){ if(await countFeatures(n,lotGeom)>0) present.push(n); } }
      if(!present.length && !forceAllVisible) return null;

      const visSnap=saveVisibility(view.map), scaleSnap=new Map(), opSnap=new Map(), blendSnap=new Map();

      try{
        return await withViewOnGeom(lotGeom, async ()=>{
          walkAny(view.map,(n)=>{
            if(!("visible"in n)) return;
            if(underDNTChain(n)) return;
            if(!isPropertyBoundaryLayer(n)){ try{ n.visible=false; }catch{} }
          });
          try{ selLayer.visible=true; }catch{}

          const isBushfireShot = /bush\s*fire|bushfire|fire\s*hazard/i.test(title || "") && !/ffdi|fire\s*danger\s*index|forest\s*fire\s*danger\s*index/i.test(title || "");
          let targets = (present.length ? present : nodes).filter(n=>!isPropertyBoundaryLayer(n));
          if(isBushfireShot){
            targets = targets.filter(n=>!isFFDIDisplayNode(n));
          }
          if(!targets.length) return null;

          const ancestors=node=>{const out=[]; let p=node?.parent; while(p){out.push(p); p=p.parent;} return out;};
          for(const n of targets){
            for(const a of [n,...ancestors(n)]){
              if(!("visible"in a)) continue;
              try{ a.visible=true; }catch{}
              if("minScale"in a || "maxScale"in a){
                if(!scaleSnap.has(a)) scaleSnap.set(a,{min:a.minScale,max:a.maxScale});
                try{ a.minScale=0; a.maxScale=0; }catch{}
              }
            }
            if("blendMode"in n){ if(!blendSnap.has(n)) blendSnap.set(n,n.blendMode); }
            if("opacity"in n){ if(!opSnap.has(n))    opSnap.set(n,n.opacity); }
          }
          if(isBushfireShot){
            walkAny(view.map,(n)=>{
              if(!isFFDIDisplayNode(n) || !("visible" in n)) return;
              try{ n.visible=false; }catch{}
            });
          }
          await awaitRenderFor(targets);
          await waitViewIdle(80);

          const shot=await takeReportScreenshot({format:"png",quality:95,width:SHOT_SIZE.width,height:SHOT_SIZE.height});

          let legendGeom=lotGeom;


          if(legendUseExtent && view?.extent){ legendGeom=view.extent; }


          else if(!legendOnLot){ try{ const onScr=geometryEngine.intersect(lotGeom,view.extent); if(onScr) legendGeom=onScr; }catch{} }

          const legendParts=[];
          const legendLabels=[];
          for(const n of targets){
            if(underDNTChain(n) && !legendAllRendererItems && !legendIncludeHiddenNodes) continue;
            if(typeof n.queryFeatures!=="function" && typeof n.queryFeatureCount!=="function") continue;
            const res = legendAllRendererItems

              ? await legendFromRendererAllItems(n)

              : await legendFromRendererUsingFeatures(n,legendGeom,{exact:legendStrictLotIntersection});

            const items = res?.items || [];
            if(items.length){
              legendLabels.push(...items.map(i=>i.label));
              const inner=items.map(i=>`<div class="row">${i.swatchHTML}${i.label.replace(/&/g,"&amp;")}</div>`).join("");
              legendParts.push(`<div style="margin-bottom:6px"><b>${(n.title||"Layer").replace(/&/g,"&amp;")}</b><div class="leg" style="margin-top:4px">${inner}</div></div>`);
            }
          }

          const count=await countFeaturesSum(isBushfireShot ? targets : nodes,lotGeom);
          const schemeLink = findPlanningSchemeLink(title, legendLabels);
          return {title,id:"rpt-"+slug(title),dataUrl:shot.dataUrl,scaleText:shot.scaleText,legendHTML:legendParts.join(""),count,overlayLayers:targets.map(n=>String(n?.title||"").trim()).filter(Boolean),schemeLink};
        });
      } finally {
        for(const [n,op] of opSnap){ try{n.opacity=op;}catch{} }
        for(const [n,bl] of blendSnap){ try{n.blendMode=bl;}catch{} }
        for(const [n,sc] of scaleSnap){ try{n.minScale=sc.min;n.maxScale=sc.max;}catch{} }
        restoreVisibility(view.map,visSnap); forcePropertyBoundariesVisible(view.map);
      }
    }

    function setRpt(msg,pct,doneStepId){
      const bar=$("rptBar"), m=$("rptMsg");
      if(m && msg!=null) m.textContent=msg;
      if(bar && pct!=null) bar.style.width=Math.max(0,Math.min(100,pct))+"%";
      if(doneStepId){ const step=$(doneStepId); if(step) step.classList.add("rptDone"); }
    }

    async function addMandatorySection(shots, title, collectorFn, geom, baseShot, emptyNote){
      try{
        const {nodes,captureOptions} = await prepareMandatoryOverlayReportSection(view.map,title,collectorFn,{geometry:geom});
        if(nodes.length){
          const restoreTncFilter=applyTransportNoiseCorridorFeatureFilter(nodes,captureOptions?.tncObjectIdsByNode);
          const s = await screenshotFor(nodes, title, geom, false, captureOptions).finally(restoreTncFilter);
          if(!s){ shots.push({title,id:"rpt-"+slug(title),dataUrl:baseShot.dataUrl,scaleText:baseShot.scaleText,legendHTML:"",count:0,note:emptyNote}); }
          else { if((s.count||0)===0) s.note=emptyNote; shots.push(s); }
        }else{
          shots.push({title,id:"rpt-"+slug(title),dataUrl:baseShot.dataUrl,scaleText:baseShot.scaleText,legendHTML:"",count:0,note:emptyNote});
        }
      }catch(err){
        console.warn("Mandatory section failed:", title, err);
        shots.push({title,id:"rpt-"+slug(title),dataUrl:baseShot.dataUrl,scaleText:baseShot.scaleText,legendHTML:"",count:0,note:emptyNote+" (layer unavailable)"});
      }
    }

    let lastReportHTML=null, lastReportTitle="Property Report";
    document.getElementById("btnPrintReport").addEventListener("click", async ()=>{
      const actions=$("rptActions");
      if(actions) actions.style.display="none";
      document.getElementById("rptOverlay").style.display="grid";
      try{
        const result = await buildAndOpenReport();
        if(result && result.html){
          lastReportHTML = result.html;
          lastReportTitle = result.title || "Property Report";
          setRpt("Report ready", 100, "rptS4");
          const msg=$("rptReadyMsg"); if(msg) msg.textContent="Report ready";
          if(actions) actions.style.display="flex";
        }else{
          document.getElementById("rptOverlay").style.display="none";
        }
      } catch(e){
        console.error(e);
        alert("Could not create report.");
        document.getElementById("rptOverlay").style.display="none";
      }
    });

    // The local VA backend uses this narrow hook to run the same report
    // builder as the visible map. It is only called from a loopback-only
    // headless browser session started by the report API.
    window.__LOT_WISE_REPORT_AUTOMATION__ = Object.freeze({
      focusOnLotPlan: (lot, plan) => focusOnLotPlan(lot, plan),
      getView: () => view,
      getSelectionLayer: () => selLayer,
      buildReport: () => buildAndOpenReport()
    });

    async function buildAndOpenReport(){
      reportInProgress = true;
      parcelFocusJobId++;
      try{
        showLoading(true);
        setRpt("Loading map...", 8);
        await mapStartupReady;
        try{ await view.when(); }catch{}

        setRpt("Locating parcel…", 12);
        let geom=null, lotText="--", areaText="-- "+M2, classText="--", addressText="--", councilText="Moreton Bay Regional Council";
        if(lastParcelInfo.feature){
          geom=lastParcelInfo.feature.geometry; ({lotText,areaText,classText,addressText,councilText}=lastParcelInfo);
        }else{
          const probe=await findParcelAtPoint(view.center);
          if(probe){ const info=parcelInfoFromFeature(probe); geom=probe.geometry; ({lotText,areaText,classText,addressText,councilText}=info); lastParcelInfo={feature:probe,...info}; }
        }
        setRpt("Parcel located", 18, "rptS1");
        let setbackResults = null;

        if(geom){
          const parcelInfo = lastParcelInfo;
          setRpt("Resolving address…", 25);
          try{ addressText=await resolveBestAddress(geom,lastParcelInfo.feature,lastParcelInfo.addressText); }catch{}
          setRpt("Address resolved", 35, "rptS2");
          lastParcelInfo.addressText = addressText || lastParcelInfo.addressText;
          setRpt("Resolving setback rules...", 38);
          try{
            lastMbrcSetbackContext = await resolveMbrcSetbackContext(geom);
            setbackResults = calculateMbrcSetbacks(parcelInfo.feature, { info: parcelInfo, context: lastMbrcSetbackContext });
            updateMbrcSetbacksPanel();
          }catch{}
        }

        setRpt("Rendering base map…", 42);
        const captureBaseShot = async({satellite=false}={})=>{
          const visSnap = saveVisibility(view.map);
          const baseBasemap = view.map?.basemap;
          const keepNativePropertyLabels = true;
          try{
            try{
              if(satellite && view.map?.basemap) view.map.basemap = "satellite";
            }catch{}
            walkAny(view.map,(n)=>{
              if(!("visible" in n)) return;
              if(n.type==="feature" || n.type==="sublayer"){
                if(keepNativePropertyLabels && isPropertyBoundaryLayer(n)) return;
                try{ n.visible=false; }catch{}
              }
            });
            try{ selLayer.visible=true; }catch{}
            await waitViewIdle(120);
            return await takeReportScreenshot({format:"png",quality:95,width:SHOT_SIZE.width,height:SHOT_SIZE.height});
          } finally {
            restoreVisibility(view.map,visSnap); forcePropertyBoundariesVisible(view.map);
            try{
              if(baseBasemap) view.map.basemap = baseBasemap;
            }catch{}
          }
        };
        const baseShot = geom
          ? await withViewOnGeom(geom, ()=>captureBaseShot({satellite:true}))
          : await captureBaseShot({satellite:true});
        const fallbackShot = geom
          ? await withViewOnGeom(geom, ()=>captureBaseShot({satellite:false}))
          : await captureBaseShot({satellite:false});

        setRpt("Collecting overlays…", 55);
        ensureSppBushfireLayer();
        const cats = geom ? await (async()=>{
          const out={zoning:[],neighbourhood:[],utilities:[],acid:[],transport:[],air:[],noise:[],bushfire:[],ffdi:[],others:[]};
          const arr=[]; walkAny(view.map,(n,underDNT)=>{ const canQuery=(typeof n?.queryFeatures==="function" || typeof n?.queryFeatureCount==="function"); const canProxy=typeof n?.createFeatureLayer==="function"; if(n && (n.type==="feature"||n.type==="sublayer") && (canQuery||canProxy) && !underDNT && !isMBRCAddressLayer(n) && !isMBRCDevelopmentApplicationLayer(n) && !isPropertyBoundaryLayer(n)) arr.push(n); });
          for(const n of arr){
            try{
              if(isQueenslandFfdiLayer(n)) continue;
              if(isSppBushfireLayer(n)) continue;
              await n.load();
              const t=n.title||"", p=nodePath(n);
              const neighbourhoodMatch=isMbrcNeighbourhoodReportLayer(n);
              const zoneMatch=isMbrcZoningReportLayer(n);
              const cnt=await countFeatures(n,geom); if(!cnt && !zoneMatch && !neighbourhoodMatch) continue;
              if(neighbourhoodMatch) out.neighbourhood.push(n);
              else if(zoneMatch) out.zoning.push(n);
              else if(isUtility(t,n.id,n.portalItem?.tags||[],p) || isWaterOrSewer(p)) out.utilities.push(n);
              else if(isAcid(t,p)) out.acid.push(n);
              else if(isTransport(t,p)) out.transport.push(n);
              else if(isAir(t,p)) out.air.push(n);
              else if(isNoise(t,p)) out.noise.push(n);
              else if(isFFDIDisplayNode(n)) out.ffdi.push(n);
              else if(isBushfire(t,p) && !isFFDIDisplayNode(n)) continue;
              else out.others.push(n);
            }catch{}
          }
          return out;
        })() : {zoning:[],neighbourhood:[],utilities:[],acid:[],transport:[],air:[],noise:[],bushfire:[],ffdi:[],others:[]};

        const shots=[];
        const tasks=[
          ["Zoning", async()=>{ await addMandatorySection(shots,"Zoning",()=>cats.zoning,geom,fallbackShot,"No MBRC zoning layer matched this parcel."); }],
          ["Neighbourhood", async()=>{ await addMandatorySection(shots,"Neighbourhood",()=>cats.neighbourhood,geom,fallbackShot,"No MBRC neighbourhood or precinct layer matched this parcel."); }],
          ["Local bushfire", async()=>{ await addMandatorySection(shots,"Bushfire - Moreton Bay Local Planning Scheme",collectLocalBushfireDisplayNodes,geom,fallbackShot,"No local bushfire level"); }],
          ["State bushfire", async()=>{ await addMandatorySection(shots,"Bushfire - Queensland State Mapping",collectStateBushfireDisplayNodes,geom,fallbackShot,"No state bushfire level"); }],
          ["Utilities", async()=>{ await addMandatorySection(shots,"Utilities",getUtilityNodes,geom,fallbackShot,"No utility overlay triggered for this property."); }],
          ["Acid overlays", async()=>{ if(cats.acid.length){ const s=await screenshotFor(cats.acid,"Acid overlays",geom); if(s) shots.push(s); }}],
          ["Transport", async()=>{ if(cats.transport.length){ const s=await screenshotFor(cats.transport,"Transport",geom); if(s) shots.push(s); }}],
          ["Air quality", async()=>{ if(cats.air.length){ const s=await screenshotFor(cats.air,"Air quality",geom); if(s) shots.push(s); }}],
          ["Local TNC", async()=>{ await addMandatorySection(shots,"Transport Noise Corridor - Local Mapping",collectLocalNoiseDisplayNodes,geom,fallbackShot,"No local Transport Noise Corridor level"); }],
          ["State TNC", async()=>{ await addMandatorySection(shots,"Transport Noise Corridor - Queensland State Mapping",collectStateNoiseDisplayNodes,geom,fallbackShot,"No state Transport Noise Corridor level"); }],
          ["Other overlays", async()=>{
            for (const n of cats.others) {
              const t = n.title || "", p = nodePath(n);
              if (/(bush\s*fire|bushfire|noise|ffdi|fire\s*danger\s*index)/i.test(t) || /(bush\s*fire|bushfire|noise|ffdi|fire\s*danger\s*index)/i.test(p)) continue;
              const s = await screenshotFor([n], n.title || "Overlay", geom);
              if (s) shots.push(s);
            }
          }]
        ];
        for(let i=0;i<tasks.length;i++){
          const [name,fn]=tasks[i];
          setRpt(`Rendering ${name}…`, 55 + Math.round(((i+1)/tasks.length)*30));
          await fn();
        }
        await addTriggeredStateHeritageReportSection({shots,map:view?.map||webmap,FeatureLayer,geometry:geom,screenshotFor,baseShot:fallbackShot});
        setRpt("Overlays rendered", 87, "rptS3");
        let qscfData=null;
        if(geom){
          setRpt("Checking Queensland parcel information", 90);
          try{ qscfData=await queryQueenslandCadastralData({lotPlan:lotText,geometry:geom}); }
          catch(error){ console.warn("QSCF cadastral/easement lookup failed",error); }
        }

        setRpt("Composing document...", 93);
        const landscapeReportTitle = formatPropertyReportTitle({ address: addressText, lot: lotText, council: councilText });
        const landscapeHTML=composeLandscapePropertyReport({
          title:landscapeReportTitle,
          address:addressText,
          lot:lotText,
          area:areaText,
          propertyClass:classText,
          council:councilText,
          generatedAt:new Date(),
          baseShot,
          shots,
          setbackResults,
          qscfData,
          hasFlood:false,
          floodUrl:null,
          floodAuthority:councilText,
          renderScale:reportScaleHTML,
          planningLink:typeof buildPlanningSchemeLink==="function"?buildPlanningSchemeLink:undefined
        });
        return {html:landscapeHTML,title:landscapeReportTitle};
      }catch(e){ console.error(e); alert("Could not create report."); }
      finally{ reportInProgress = false; showLoading(false); }
    }

    (function wireReportActions(){
      const openBtn=$("openReportBtn");
      if(openBtn){
        openBtn.addEventListener("click", ()=>{
          if(!isAccessActive()){
            setGateMessage("Session expired", "Your access window has ended. Please purchase again to open a report.");
            setGateVisible(true);
            setTimerVisible(false);
            return;
          }
          if(!lastReportHTML){ alert("Report not ready yet."); return; }
          const w=window.open("about:blank","_blank");
          if(!w){ alert("Please allow pop-ups to view the report."); return; }
          w.document.open();
          w.document.write(lastReportHTML);
          w.document.close();
          try{ w.document.title = lastReportTitle; }catch{}
          document.getElementById("rptOverlay").style.display="none";
          finalizeTokenAndLock();
        });
      }
    })();

    /* ---------------- Tabs & Home ---------------- */
    ;[["summary"],["setbacks"],["proposal"],["yield"]].forEach(([name])=>{
      const t=$("tab-"+name), p=$("panel-"+name);
      if(!t||!p) return;
      t.addEventListener("click",()=>{
        document.querySelectorAll(".tab").forEach(el=> el.setAttribute("aria-selected","false"));
        document.querySelectorAll(".panel").forEach(el=> el.classList.remove("active"));
        t.setAttribute("aria-selected","true"); p.classList.add("active");
      });
    });
    $("btnHome").addEventListener("click",event=>{
      event.preventDefault();
      window.location.assign(new URL("Index.html",window.location.href).href);
    });

    /* ---------------- POD Upload ---------------- */
    (function initPodUpload(){
      const form = $("podForm");
      const input = $("podFile");
      const statusEl = $("podStatus");
      const list = $("podResultList");
      const wrap = $("podResultWrap");
      const submitBtn = $("podSubmitBtn");
      const aligner = $("podAligner");
      const canvas = $("podCanvas");
      const alignStatus = $("podAlignStatus");
      const startAlignBtn = $("podStartAlignBtn");
      const clearAlignBtn = $("podClearAlignBtn");
      const pageSelect = $("podPageSelect");
      const pageInfo = $("podPageInfo");
      const btnRotL = $("podRotateLeft");
      const btnRotR = $("podRotateRight");
      const btnScaleDown = $("podScaleDown");
      const btnScaleUp = $("podScaleUp");
      const btnRefit = $("podRefitBtn");
      const btnFitParcel = $("fitParcelBtn");
      const traceStartBtn = $("traceStartBtn");
      const traceFinishBtn = $("traceFinishBtn");
      const traceUndoBtn = $("traceUndoBtn");
      const traceClearBtn = $("traceClearBtn");
      const traceStatus = $("traceStatus");
      if(!form || !input || !statusEl) return;

      const setStatus = (msg, isError=false)=>{
        statusEl.textContent = msg;
        statusEl.classList.toggle("error", !!isError);
      };
      const setAlignStatus = (msg)=>{ if(alignStatus) alignStatus.textContent = msg; };
      let podOverlayLayer=null;
      const podMarkerLayer=new GraphicsLayer({id:"podAlignMarkers", listMode:"hide"}); webmap.add(podMarkerLayer);
      const podFrameLayer=new GraphicsLayer({id:"podOverlayFrame", listMode:"hide"}); webmap.add(podFrameLayer);
      const podTraceLayer=new GraphicsLayer({id:"podTraceLayer", title:"POD Trace", listMode:"show"}); webmap.add(podTraceLayer);
      const podAlignState={
        imgData:null,
        imgWidth:0,
        imgHeight:0,
        pdf:null,
        pdfPage:1,
        imgPoints:[],
        mapPoints:[],
        mapHandle:null
      };
      const overlayState={
        center:null,
        baseW:0,
        baseH:0,
        rotDeg:0,
        scale:1,
        href:null,
        spatialReference:null,
        corners:null
      };

      const orderPoints=(arr)=>{
        if(!arr || arr.length<3) return arr||[];
        const pts=[...arr];
        const cx=pts.reduce((s,p)=>s+p.x,0)/pts.length;
        const cy=pts.reduce((s,p)=>s+p.y,0)/pts.length;
        pts.sort((a,b)=>Math.atan2(a.y-cy,a.x-cx)-Math.atan2(b.y-cy,b.x-cx));
        // rotate so first point is closest to top-left (smallest x+y)
        let startIdx=0, best=Infinity;
        pts.forEach((p,i)=>{
          const score=p.x+p.y;
          if(score<best){ best=score; startIdx=i; }
        });
        const ordered=[];
        for(let i=0;i<pts.length;i++){
          ordered.push(pts[(startIdx+i)%pts.length]);
        }
        // ensure we always return 4 points (truncate if needed)
        return ordered.slice(0,4);
      };
      const addMapMarker=(pt,idx)=>{
        try{
          podMarkerLayer.add(new Graphic({
            geometry: pt,
            symbol:{
              type:"simple-marker",
              style:"cross",
              color:[192,59,65,1],
              size:16,
              outline:{color:"#fff", width:1.5}
            },
            popupTemplate:null
          }));
        }catch{}
      };
      const resetAlign=()=>{
        podAlignState.imgPoints=[];
        podAlignState.mapPoints=[];
        if(podAlignState.mapHandle){
          podAlignState.mapHandle.remove();
          podAlignState.mapHandle=null;
        }
        try{ view.container.style.cursor="default"; }catch{}
        try{ podMarkerLayer.removeAll(); }catch{}
        overlayState.center=null;
        overlayState.href=null;
        overlayState.baseW=0;
        overlayState.baseH=0;
        overlayState.rotDeg=0;
        overlayState.scale=1;
        overlayState.corners=null;
        drawPodPreview();
        setAlignStatus("Pick 2 points on the POD, then 2 on the map.");
      };
      const clearOverlay=()=>{
        if(podOverlayLayer){
          try{ podOverlayLayer.source=[]; }catch{}
        }
        try{ podFrameLayer.removeAll(); }catch{}
        resetAlign();
      };
      const ensureOverlayLayer=()=>{
        if(!podOverlayLayer){
          podOverlayLayer = new MediaLayer({id:"podOverlayLayer", title:"POD Overlay", opacity:0.85, source:[], listMode:"show", visible:true});
          webmap.add(podOverlayLayer);
        }
        try{ podOverlayLayer.visible = true; }catch{}
        try{
          if(webmap.layers && typeof webmap.reorder==="function"){
            webmap.reorder(podOverlayLayer, webmap.layers.length-1); // push to top
          }
        }catch{}
        return podOverlayLayer;
      };
      const drawOverlayFromState=()=>{
        if(!overlayState.href || (!overlayState.corners && !overlayState.center)) return;
        let corners;
        if(overlayState.corners){
          corners = overlayState.corners;
        }else{
          const halfW = (overlayState.baseW * overlayState.scale) / 2;
          const halfH = (overlayState.baseH * overlayState.scale) / 2;
          const rad = overlayState.rotDeg * Math.PI/180;
          const cos = Math.cos(rad), sin = Math.sin(rad);
          const cornersLocal = [
            {x:-halfW,y:-halfH}, // top-left
            {x: halfW,y:-halfH}, // top-right
            {x: halfW,y: halfH}, // bottom-right
            {x:-halfW,y: halfH}  // bottom-left
          ];
          corners = cornersLocal.map(p=>({
            x: overlayState.center.x + p.x*cos - p.y*sin,
            y: overlayState.center.y + p.x*sin + p.y*cos,
            spatialReference: overlayState.spatialReference
          }));
        }
        const ordered = orderPoints(corners);
        const layer=ensureOverlayLayer();
        try{
          layer.source=[new ImageElement({
            href: overlayState.href,
            opacity:0.8,
            georeference:{
              type:"corners",
              topLeft: ordered[0],
              topRight: ordered[1],
              bottomRight: ordered[2],
              bottomLeft: ordered[3]
            }
          })];
          podFrameLayer.removeAll();
          podFrameLayer.add(new Graphic({
            geometry:{type:"polygon", spatialReference: overlayState.spatialReference, rings:[
              [ordered[0].x, ordered[0].y],
              [ordered[1].x, ordered[1].y],
              [ordered[2].x, ordered[2].y],
              [ordered[3].x, ordered[3].y],
              [ordered[0].x, ordered[0].y]
            ]},
            symbol:{ type:"simple-fill", color:[0,0,0,0], outline:{color:[255,0,0,180], width:2} }
          }));
        }catch(e){
          console.warn("overlay render failed", e);
        }
      };
      const computeOverlayFromPoints=(podPts,mapPts)=>{
        if(podPts.length<2 || mapPts.length<2) return null;
        const podW=podAlignState.imgWidth, podH=podAlignState.imgHeight;
        if(!podW || !podH) return null;
        const centerImg={x:podW/2,y:podH/2};
        const cornersImg=[
          {x:0,y:0},
          {x:podW,y:0},
          {x:podW,y:podH},
          {x:0,y:podH}
        ];
        // 4-point: map both sets to ordered corners
        if(podPts.length>=4 && mapPts.length>=4){
        const pOrd = orderPoints(podPts).slice(0,4);
        const mOrd = orderPoints(mapPts).slice(0,4);
        const width=Math.hypot(pOrd[1].x-pOrd[0].x, pOrd[1].y-pOrd[0].y);
        const height=Math.hypot(pOrd[3].x-pOrd[0].x, pOrd[3].y-pOrd[0].y);
        const center={
          x:(mOrd.reduce((s,p)=>s+p.x,0))/4,
          y:(mOrd.reduce((s,p)=>s+p.y,0))/4,
          spatialReference:mOrd[0].spatialReference
        };
          return {
            center,
            baseW:width,
            baseH:height,
            rotDeg:0,
            corners:mOrd,
            spatialReference:mOrd[0].spatialReference
          };
        }
        const fit=(mA,mB)=>{
          const pA=podPts[0], pB=podPts[1];
          const vP={x:pB.x-pA.x,y:pB.y-pA.y};
          const vM={x:mB.x-mA.x,y:mB.y-mA.y};
          const lenP=Math.hypot(vP.x,vP.y);
          const lenM=Math.hypot(vM.x,vM.y);
          if(lenP===0 || lenM===0) return null;
          const scale=lenM/lenP;
          const rot=Math.atan2(vM.y,vM.x)-Math.atan2(vP.y,vP.x);
          const cos=Math.cos(rot), sin=Math.sin(rot);
          const rotScale=(p)=>({x:(p.x*cos-p.y*sin)*scale, y:(p.x*sin+p.y*cos)*scale});
          const t={
            x: mA.x - rotScale({x:pA.x-centerImg.x,y:pA.y-centerImg.y}).x,
            y: mA.y - rotScale({x:pA.x-centerImg.x,y:pA.y-centerImg.y}).y,
            spatialReference: mA.spatialReference
          };
          const transform=(pt)=>{
            const rel={x:pt.x-centerImg.x,y:pt.y-centerImg.y};
            const r=rotScale(rel);
            return {x:t.x+r.x,y:t.y+r.y, spatialReference:t.spatialReference};
          };
          const tpA=transform(pA), tpB=transform(pB);
          const err=Math.hypot(tpA.x-mA.x,tpA.y-mA.y)+Math.hypot(tpB.x-mB.x,tpB.y-mB.y);
          const corners=cornersImg.map(c=>transform(c));
          const center={
            x:(corners.reduce((s,p)=>s+p.x,0))/4,
            y:(corners.reduce((s,p)=>s+p.y,0))/4,
            spatialReference:t.spatialReference
          };
          const width=Math.hypot(corners[1].x-corners[0].x, corners[1].y-corners[0].y);
          const height=Math.hypot(corners[3].x-corners[0].x, corners[3].y-corners[0].y);
          const rotDeg=Math.atan2(corners[1].y-corners[0].y, corners[1].x-corners[0].x)*180/Math.PI;
          return {err, center, width, height, rotDeg, corners};
        };
        // try both map point orders to make user order irrelevant
        const fit1=fit(mapPts[0], mapPts[1]);
        const fit2=fit(mapPts[1], mapPts[0]);
        const best = (!fit2 || (fit1 && fit1.err<=fit2.err)) ? fit1 : fit2;
        if(!best) return null;
        return {
          center: best.center,
          baseW: best.width,
          baseH: best.height,
          rotDeg: best.rotDeg,
          corners: orderPoints(best.corners),
          spatialReference: best.center.spatialReference
        };
      };
      const drawPodPreview=()=>{
        if(!canvas || !podAlignState.imgData) return;
        const ctx = canvas.getContext("2d");
        const img = new Image();
        img.onload=()=>{
          canvas.width = img.width;
          canvas.height = img.height;
          ctx.clearRect(0,0,canvas.width,canvas.height);
          ctx.drawImage(img,0,0);
          ctx.fillStyle="rgba(192,59,65,0.9)";
          ctx.strokeStyle="white";
          ctx.lineWidth=2;
          podAlignState.imgPoints.forEach((p,i)=>{
            ctx.beginPath();
            ctx.arc(p.x,p.y,6,0,Math.PI*2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle="white";
            ctx.font="12px sans-serif";
            ctx.fillText(String(i+1), p.x+8, p.y+4);
            ctx.fillStyle="rgba(192,59,65,0.9)";
          });
        };
        img.src = podAlignState.imgData;
      };
      const renderPdfPage=async(pageNum=1)=>{
        if(!podAlignState.pdf || !canvas) return;
        try{
          const pdfPage = await podAlignState.pdf.getPage(pageNum);
          const viewport = pdfPage.getViewport({scale:2.5});
          const ctx = canvas.getContext("2d");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          ctx.fillStyle="#111";
          ctx.fillRect(0,0,canvas.width,canvas.height);
          await pdfPage.render({canvasContext:ctx, viewport}).promise;
          podAlignState.imgData = canvas.toDataURL("image/png");
          podAlignState.imgWidth = canvas.width;
          podAlignState.imgHeight = canvas.height;
          podAlignState.imgPoints=[];
          drawPodPreview();
          setAlignStatus("Click 2 points on the POD, then 2 points on the map.");
          if(pageInfo) pageInfo.textContent = `Rendering page ${pageNum} of ${podAlignState.pdf.numPages}`;
        }catch(e){
          console.warn("Render pdf page failed",e);
          setAlignStatus("Could not render this page.");
        }
      };
      const placeOverlay=()=>{
        if(podAlignState.imgPoints.length<2 || podAlignState.mapPoints.length<2){
          setAlignStatus("Need 2 POD points and 2 map points.");
          return;
        }
        const fit = computeOverlayFromPoints(podAlignState.imgPoints, podAlignState.mapPoints);
        if(!fit){
          setAlignStatus("Could not compute fit from points.");
          return;
        }
        overlayState.center = fit.center;
        overlayState.baseW = fit.baseW;
        overlayState.baseH = fit.baseH;
        overlayState.rotDeg = fit.rotDeg;
        overlayState.scale = 1;
        overlayState.href = podAlignState.imgData;
        overlayState.spatialReference = fit.spatialReference;
        overlayState.corners = fit.corners;
        drawOverlayFromState();
        setAlignStatus(`Overlay placed. rot ${overlayState.rotDeg.toFixed(1)}°, scale ${(overlayState.scale*100).toFixed(1)}%. Use Clear to reset or nudge to fine tune.`);
        try{ view.goTo(fit.center,{animate:false}); }catch{}
      };
      if(canvas){
        canvas.addEventListener("click",evt=>{
          if(!podAlignState.imgData) return;
          const rect=canvas.getBoundingClientRect();
          const x=(evt.clientX-rect.left)*(canvas.width/rect.width);
          const y=(evt.clientY-rect.top)*(canvas.height/rect.height);
          if(podAlignState.imgPoints.length>=4) podAlignState.imgPoints=[];
          podAlignState.imgPoints.push({x,y});
          drawPodPreview();
          const need = podAlignState.imgPoints.length>=4 ? 4 : 2;
          setAlignStatus(`POD points: ${podAlignState.imgPoints.length}/${need}. ${podAlignState.imgPoints.length<need?"Click another point on the POD.":"Now click matching points on the map (press Pick points)."} `);
        });
      }
      startAlignBtn?.addEventListener("click",()=>{
        if(!podAlignState.imgData){
          setAlignStatus("Upload a POD first.");
          return;
        }
        if(podAlignState.imgPoints.length<2){
          setAlignStatus("Pick at least 2 points on the POD preview first (4 for best fit).");
          return;
        }
        podAlignState.mapPoints=[];
        if(podAlignState.mapHandle){
          podAlignState.mapHandle.remove();
          podAlignState.mapHandle=null;
        }
        ensureOverlayLayer();
        try{ podMarkerLayer.removeAll(); }catch{}
        try{ podFrameLayer.removeAll(); }catch{}
        view.container.style.cursor="crosshair";
        const need = podAlignState.imgPoints.length>=4 ? 4 : 2;
        setAlignStatus(`Click ${need} matching point(s) on the map (zoom in for accuracy).`);
        podAlignState.mapHandle = view.on("click",evt=>{
          const pt = view.toMap(evt);
          if(!pt){
            setAlignStatus("Click inside the map area.");
            return;
          }
          podAlignState.mapPoints.push(pt);
          addMapMarker(pt, podAlignState.mapPoints.length);
          const needNow = podAlignState.imgPoints.length>=4 ? 4 : 2;
          setAlignStatus(`Map points: ${podAlignState.mapPoints.length}/${needNow}`);
          if(podAlignState.mapPoints.length>=needNow){
            podAlignState.mapHandle.remove();
            podAlignState.mapHandle=null;
            view.container.style.cursor="default";
            placeOverlay();
          }
        });
      });
      const adjustOverlay=(deltaRot, deltaScale)=>{
        if(!overlayState.center) return;
        if(typeof deltaRot==="number") overlayState.rotDeg += deltaRot;
        if(typeof deltaScale==="number") overlayState.scale = Math.max(0.1, overlayState.scale * deltaScale);
        // when nudging, recompute corners from center/rot/scale to keep transforms aligned
        overlayState.corners=null;
        drawOverlayFromState();
        setAlignStatus(`Overlay rot ${overlayState.rotDeg.toFixed(1)}°, scale ${(overlayState.scale*100).toFixed(1)}%.`);
      };
      btnRotL?.addEventListener("click",()=>adjustOverlay(-2, null));
      btnRotR?.addEventListener("click",()=>adjustOverlay(2, null));
      btnScaleDown?.addEventListener("click",()=>adjustOverlay(null, 0.95));
      btnScaleUp?.addEventListener("click",()=>adjustOverlay(null, 1.05));
      btnRefit?.addEventListener("click",()=>{
        if(podAlignState.imgPoints.length>=2 && podAlignState.mapPoints.length>=2){
          placeOverlay();
        }else{
          setAlignStatus("Pick 2 POD points and 2 map points, then Refit.");
        }
      });
      btnFitParcel?.addEventListener("click",()=>{
        const feat = lastParcelInfo?.feature;
        if(!feat || !feat.geometry){
          setAlignStatus("Select a parcel first, then Fit to parcel.");
          return;
        }
        const geom = feat.geometry.extent ? feat.geometry : geometryEngine.convexHull(feat.geometry);
        const ext = geom.extent || geometryEngine.extent(geom);
        if(!ext){
          setAlignStatus("Could not read parcel extent.");
          return;
        }
        const corners=[
          {x:ext.xmin,y:ext.ymax,spatialReference:geom.spatialReference},
          {x:ext.xmax,y:ext.ymax,spatialReference:geom.spatialReference},
          {x:ext.xmax,y:ext.ymin,spatialReference:geom.spatialReference},
          {x:ext.xmin,y:ext.ymin,spatialReference:geom.spatialReference}
        ];
        overlayState.center = {x:(ext.xmin+ext.xmax)/2, y:(ext.ymin+ext.ymax)/2, spatialReference:geom.spatialReference};
        overlayState.baseW = ext.width;
        overlayState.baseH = ext.height;
        overlayState.rotDeg = 0;
        overlayState.scale = 1;
        overlayState.href = podAlignState.imgData;
        overlayState.spatialReference = geom.spatialReference;
        overlayState.corners = orderPoints(corners);
        drawOverlayFromState();
        setAlignStatus("Overlay fitted to parcel extent. Use nudge/trace to refine.");
        try{ view.goTo(ext,{animate:false}); }catch{}
      });

      const drawTracePreview=()=>{
        try{ if(traceState.preview) podTraceLayer.remove(traceState.preview); }catch{}
        if(traceState.points.length<2) return;
        const geom = traceState.points.length>=3
          ? {type:"polygon", spatialReference:view.spatialReference, rings:[traceState.points.map(p=>[p.x,p.y]).concat([[traceState.points[0].x, traceState.points[0].y]])]}
          : {type:"polyline", spatialReference:view.spatialReference, paths:[traceState.points.map(p=>[p.x,p.y])]};
        const sym = geom.type==="polygon"
          ? {type:"simple-fill", color:[255,0,0,40], outline:{color:[255,0,0,200], width:2}}
          : {type:"simple-line", color:[255,0,0,200], width:2};
        traceState.preview = new Graphic({geometry:geom, symbol:sym});
        podTraceLayer.add(traceState.preview);
      };
      const stopTrace=()=>{
        if(traceState.handle){ traceState.handle.remove(); traceState.handle=null; }
        traceState.active=false;
        view.container.style.cursor="default";
      };
      const setTraceMsg=msg=>{ if(traceStatus) traceStatus.textContent=msg; };

      traceStartBtn?.addEventListener("click",()=>{
        stopTrace();
        traceState.points=[];
        drawTracePreview();
        traceState.active=true;
        view.container.style.cursor="crosshair";
        setTraceMsg("Tracing: click to add vertices, Finish to close.");
        traceState.handle = view.on("immediate-click",evt=>{
          const pt = view.toMap(evt);
          if(!pt) return;
          const pObj={x:pt.x,y:pt.y,spatialReference:pt.spatialReference};
          traceState.points.push(pObj);
          addTraceMarker(pt);
          drawTracePreview();
          setTraceMsg(`Tracing: ${traceState.points.length} point(s). Finish to close.`);
        });
      });
      traceFinishBtn?.addEventListener("click",()=>{
        if(!traceState.active || traceState.points.length<3){
          setTraceMsg("Need at least 3 points to finish.");
          return;
        }
        stopTrace();
        drawTracePreview();
        setTraceMsg("Trace saved. Start to digitize another.");
      });
      traceUndoBtn?.addEventListener("click",()=>{
        if(!traceState.points.length) return;
        traceState.points.pop();
        try{ podMarkerLayer.removeAll(); traceState.points.forEach(p=>addTraceMarker(p)); }catch{}
        drawTracePreview();
        setTraceMsg(`Tracing: ${traceState.points.length} point(s).`);
      });
      traceClearBtn?.addEventListener("click",()=>{
        stopTrace();
        traceState.points=[];
        try{ podTraceLayer.removeAll(); }catch{}
        try{ podMarkerLayer.removeAll(); }catch{}
        setTraceMsg("Trace cleared.");
      });
      pageSelect?.addEventListener("change",async()=>{
        const pageNum = Number(pageSelect.value);
        if(Number.isFinite(pageNum) && pageNum>=1 && podAlignState.pdf){
          await renderPdfPage(pageNum);
        }
      });
      clearAlignBtn?.addEventListener("click",()=>{
        clearOverlay();
        setAlignStatus("Overlay cleared.");
      });

      const setBusy = busy=>{
        if(submitBtn){
          submitBtn.disabled = busy;
          submitBtn.textContent = busy ? "Uploading..." : "Upload & Import";
        }
        if(input){
          input.disabled = busy;
        }
      };
      const renderResults = (items=[])=>{
        if(!wrap || !list) return;
        if(!items.length){
          wrap.hidden = true;
          list.innerHTML = "";
          return;
        }
        wrap.hidden = false;
        list.innerHTML = items.map(sub=>{
          const lotRaw = sub.lot || "";
          const planRaw = sub.plan || "";
          const lot = htmlEsc(lotRaw || "?");
          const plan = htmlEsc(planRaw || "Unknown plan");
          const area = sub.areaSqm ? `${sub.areaSqm.toLocaleString()} sqm` : "Area N/A";
          const btn = (sub.lot && sub.plan)
            ? `<button class="pod-zoom-btn" data-lot="${attrEsc(lotRaw)}" data-plan="${attrEsc(planRaw)}">Use</button>`
            : "";
          return `<li><div class="pod-result-row">${btn}<div>Lot ${lot} on ${plan} (${area})</div></div></li>`;
        }).join("");
      };
      list?.addEventListener("click", async evt=>{
        const btn = evt.target.closest(".pod-zoom-btn");
        if(!btn) return;
        evt.preventDefault();
        let {lot, plan} = btn.dataset;
        if(!lot || !plan){
          const txt = (btn.closest(".pod-result-row")?.innerText || "").trim();
          const m = txt.match(/Lot\s+(\S+)\s+on\s+(\S+)/i);
          if(m){ lot = m[1]; plan = m[2]; }
        }
        if(!lot || !plan){
          setStatus("Missing lot/plan on selection.", true);
          return;
        }
        setBusy(true);
        setStatus(`Zooming to Lot ${lot} on ${plan}...`);
        const ok = await focusOnLotPlan(lot, plan);
        setBusy(false);
        setStatus(ok ? `Focused on Lot ${lot} on ${plan}.` : `Could not locate Lot ${lot} on ${plan} in the available parcel datasets.`, !ok);
      });

      input.addEventListener("change",()=>{
        const file = input.files && input.files[0];
        const nameEl = $("podFileName");
        if(file){
          if(nameEl) nameEl.textContent = file.name;
          setStatus(`Ready to import ${file.name}`);
        }else{
          if(nameEl) nameEl.textContent = "No file chosen";
          setStatus("Select a POD PDF to begin.");
          renderResults([]);
          if(aligner) aligner.hidden = true;
        }
      });

      form.addEventListener("submit", async evt=>{
        evt.preventDefault();
        if(!input.files || !input.files.length){
          setStatus("Choose a POD PDF first.", true);
          return;
        }
        const file = input.files[0];

        setBusy(true);
        setStatus("Parsing PDF locally...");
        renderResults([]);
        if(aligner) aligner.hidden = true;

        try{
          const text = await extractPdfText(file);
          if(!text || !text.trim()){
            throw new Error("PDF did not contain readable text.");
          }
          const subdivisions = parseSubdivisionsFromText(text);
          renderResults(subdivisions);
          // Render first page preview for overlaying
          if(window.pdfjsLib && canvas && aligner){
            try{
          const buffer = await file.arrayBuffer();
          const pdf = await window.pdfjsLib.getDocument({data:buffer}).promise;
          podAlignState.pdf = pdf;
          podAlignState.pdfPage = 1;
          if(pageSelect){
            pageSelect.innerHTML = "";
            for(let i=1;i<=pdf.numPages;i++){
              const opt=document.createElement("option");
              opt.value=String(i); opt.textContent=String(i);
              if(i===1) opt.selected=true;
              pageSelect.appendChild(opt);
            }
          }
          podAlignState.imgPoints=[];
          podAlignState.mapPoints=[];
          aligner.hidden = false;
          await renderPdfPage(1);
        }catch(e){
          console.warn("POD preview render failed", e);
          setAlignStatus("Could not render POD preview.");
        }
      }

          const count = subdivisions.length;
          let msg = count ? `Parsed ${count} subdivision${count===1? "":"s"} locally.` : "No subdivisions detected.";
          let statusError = false;
          const focusTarget = subdivisions.find(sub=>sub.lot && sub.plan);
          if(count === 1 && focusTarget){
            const zoomed = await focusOnLotPlan(focusTarget.lot, focusTarget.plan);
            if(zoomed){
              msg += ` Zoomed to Lot ${focusTarget.lot} on ${focusTarget.plan}.`;
            }else{
              msg += ` Could not locate Lot ${focusTarget.lot} on ${focusTarget.plan} in the available parcel datasets.`;
              statusError = true;
            }
          }else if(count > 1){
            msg += " Choose a lot below to zoom.";
          }
          msg += " Upload to ArcGIS coming soon.";
          setStatus(msg, statusError);
        }catch(err){
          console.error(err);
          setStatus(err.message || "Local parsing failed", true);
        }finally{
          setBusy(false);
        }
      });

      const dropZone = $("podDropZone");
      const setFile = file=>{
        if(!file) return;
        const dt = new DataTransfer();
        dt.items.add(file);
        input.files = dt.files;
        const nameEl = $("podFileName");
        if(nameEl) nameEl.textContent = file.name;
        setStatus(`Ready to import ${file.name}`);
      };
      const prevent = e=>{ e.preventDefault(); e.stopPropagation(); };
      ["dragenter","dragover","dragleave","drop"].forEach(ev=>{
        dropZone?.addEventListener(ev, prevent);
      });
      dropZone?.addEventListener("dragenter", ()=> dropZone.classList.add("dragover"));
      dropZone?.addEventListener("dragleave", ()=> dropZone.classList.remove("dragover"));
      dropZone?.addEventListener("dragend", ()=> dropZone.classList.remove("dragover"));
      dropZone?.addEventListener("drop", ev=>{
        dropZone.classList.remove("dragover");
        const file = ev.dataTransfer?.files?.[0];
        if(file && file.type==="application/pdf"){
          setFile(file);
        }else{
          setStatus("Drop a PDF file.", true);
        }
      });
    })();

    /* ============================================================
       === Lot/Plan Search source (QLD) ============================
       ============================================================ */

    function normalizePlanText(p){ return String(p||"").toUpperCase().replace(/\s+/g,""); }
    function parseLotPlan(text){
      if(!text) return null;
      let s=String(text).toUpperCase();
      s=s.replace(/[,]+/g," ").replace(/\b(?:ON|LOT|PLAN)\b/ig," ").replace(/\s+/g," ").trim();
      s=s.replace(/^\s*D(?=\s*\d)/, "");
      s=s.replace(/^\s*D\s+/, "");
      s=s.trim();
      let m = s.match(/^(\d+[A-Z]?)\s*\/\s*([A-Z]{1,4}\s*\d{1,9})$/);
      if(m) return {lot:normalizeCadastralLot(m[1]), plan:normalizePlanText(m[2])};
      m = s.match(/^(\d+[A-Z]?)\s+([A-Z]{1,4}\s*\d{1,9})$/);
      if(m) return {lot:normalizeCadastralLot(m[1]), plan:normalizePlanText(m[2])};
      m = s.match(/^([A-Z]{1,4}\s*\d{1,9})\s+(\d+[A-Z]?)$/);
      if(m) return {lot:normalizeCadastralLot(m[2]), plan:normalizePlanText(m[1])};
      m = s.match(/^(\d+[A-Z]?)([A-Z]{1,4}\s*\d{1,9})$/);
      if(m) return {lot:normalizeCadastralLot(m[1]), plan:normalizePlanText(m[2])};
      return null;
    }

    let _parcelLayerCache=null;
    async function getParcelLayers(){
      if(_parcelLayerCache) return _parcelLayerCache;
      const candidates=flattenFeatureNodes();
      const layers=[];
      for(const n of candidates){
        try{
          if(isSppBushfireLayer(n)) continue;
          await n.load();
          const isPoly = n.geometryType==="polygon";
          const hasFields = hasParcelFields(n);
          if(isPoly && (looksLikeParcelLayer(n) || hasFields)){
            layers.push(n);
          }else if(!isPoly && hasFields){
            layers.push(n);
          }
        }catch{}
      }
      _parcelLayerCache=layers;
      return layers;
    }

    function escSQL(s){ return String(s).replace(/'/g,"''"); }
    function isIntegerField(f){ const t=String(f.type||"").toLowerCase(); return t.indexOf("integer")!==-1; }
    function isTextField(f){ const t=String(f.type||"").toLowerCase(); return t.indexOf("string")!==-1; }
    function sqlField(name){
      const n = String(name||"");
      return /[^A-Za-z0-9_]/.test(n) ? `"${n.replace(/"/g,'""')}"` : n;
    }

    const normalizedFieldName=name=>String(name||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
    const COMBINED_LOT_PLAN_FIELD_NAMES=new Set(["LOTPLAN","LOTPLANNO","LOTPLANTXT","LOTPLANTEXT"]);
    const LOT_FIELD_NAMES=new Set(["LOT","LOTNO","LOTNUMBER","LOTNUM"]);
    const PLAN_FIELD_NAMES=new Set(["PLAN","PLANNO","PLANNUMBER","PLANNUM"]);
    function exactTextClauses(field, values){
      const unique=[...new Set(values.map(value=>String(value||"").toUpperCase()).filter(Boolean))];
      const fieldExpr=`UPPER(${sqlField(field.name)})`;
      const clauses=[];
      for(const value of unique){
        clauses.push(`${fieldExpr}='${escSQL(value)}'`);
      }
      return clauses;
    }

    function buildFallbackLotPlanWhere(lot, plan, fields={lot:"lot",plan:"plan",combined:"lotplan"}){
      if(!lot || !plan) return null;
      const lotValues=[String(lot),normalizeCadastralLot(lot)];
      const planValues=[String(plan),normalizeCadastralPlan(plan)];
      const combinedValues=[];
      for(const lotValue of lotValues){
        for(const planValue of planValues){
          combinedValues.push(`${lotValue}/${planValue}`,`${lotValue}${planValue}`);
        }
      }
      const lotClauses=exactTextClauses({name:fields.lot},lotValues);
      const planClauses=exactTextClauses({name:fields.plan},planValues);
      const combinedClauses=exactTextClauses({name:fields.combined},combinedValues);
      return `((${combinedClauses.join(" OR ")}) OR ((${lotClauses.join(" OR ")}) AND (${planClauses.join(" OR ")})))`;
    }

    async function queryLotPlanFallback(lot, plan){
      if(!LOTPLAN_FALLBACK_URLS.length) return [];
      const results=[];
      for(const url of LOTPLAN_FALLBACK_URLS){
        const fields=/property_boundaries_parcel/i.test(url)
          ? {lot:"LOT",plan:"PLAN_",combined:"LOTPLAN"}
          : {lot:"lot",plan:"plan",combined:"lotplan"};
        const where=buildFallbackLotPlanWhere(lot,plan,fields);
        try{
          const params = new URLSearchParams({
            f:"json",
            where,
            outFields:"*",
            returnGeometry:"true",
            outSR:String(view?.spatialReference?.wkid||3857),
            maxRecordCountFactor:"5"
          });
          const res = await fetch(`${url}/query`,{
            method:"POST",
            headers:{"Content-Type":"application/x-www-form-urlencoded"},
            body:params
          });
          if(!res.ok) throw new Error("Fallback lot plan query failed: "+res.status);
          const json = await res.json();
          (json.features||[]).forEach(f=>{
            const g = Graphic.fromJSON ? Graphic.fromJSON(f) : new Graphic({geometry:f.geometry,attributes:f.attributes});
            if(!g.geometry && f.geometry) g.geometry = f.geometry;
            if(g.geometry && !g.geometry.spatialReference){
              g.geometry.spatialReference = view?.spatialReference || { wkid: 102100 };
            }
            if(matchesLotPlan(g,lot,plan)) results.push({layer:{title:"Lot/Plan (Fallback)"}, feature:g});
          });
          if(results.length) break;
        }catch(e){
          console.warn("Lot/Plan fallback error:", e);
        }
      }
      return results;
    }

    function buildLotPlanWhere(layer, lot, plan){
      const flds = Array.isArray(layer.fields)?layer.fields:[];
      const combinedFields=flds.filter(f=>COMBINED_LOT_PLAN_FIELD_NAMES.has(normalizedFieldName(f.name)));
      const lotFields=flds.filter(f=>LOT_FIELD_NAMES.has(normalizedFieldName(f.name)));
      const planFields=flds.filter(f=>PLAN_FIELD_NAMES.has(normalizedFieldName(f.name)));

      const lotClauses=[];
      const lotNum = Number(lot);
      for(const f of lotFields){
        if(isIntegerField(f) && !Number.isNaN(lotNum)){
          lotClauses.push(`${sqlField(f.name)}=${lotNum}`);
        }else if(isTextField(f)){
          lotClauses.push(...exactTextClauses(f,[String(lot),normalizeCadastralLot(lot)]));
        }
      }

      const planClauses=[];
      for(const f of planFields){
        if(isTextField(f)){
          planClauses.push(...exactTextClauses(f,[String(plan),normalizeCadastralPlan(plan)]));
        }
      }

      const combinedClauses=[];
      const lotValues=[String(lot),normalizeCadastralLot(lot)];
      const planValues=[String(plan),normalizeCadastralPlan(plan)];
      const combinedValues=[];
      for(const lotValue of lotValues){
        for(const planValue of planValues){
          combinedValues.push(`${lotValue}/${planValue}`,`${lotValue}${planValue}`);
        }
      }
      for(const f of combinedFields){
        if(isTextField(f)) combinedClauses.push(...exactTextClauses(f,combinedValues));
      }

      const exactAlternatives=[];
      if(combinedClauses.length) exactAlternatives.push(`(${combinedClauses.join(" OR ")})`);
      if(lotClauses.length && planClauses.length){
        exactAlternatives.push(`((${lotClauses.join(" OR ")}) AND (${planClauses.join(" OR ")}))`);
      }
      return exactAlternatives.length ? exactAlternatives.join(" OR ") : null;
    }

    async function queryLotPlanAcrossLayers(lot, plan){
      const layers = await getParcelLayers();
      const out=[];
      for(const L of layers){
        try{
          const where = buildLotPlanWhere(L, lot, plan);
          if(!where) continue;
          const q = await L.queryFeatures({
            where,
            outFields:["*"],
            returnGeometry:true,
            maxRecordCountFactor:5
          });
          for(const f of (q.features||[])){
            if(matchesLotPlan(f,lot,plan)) out.push({layer:L, feature:f});
          }
        }catch(e){ /* ignore per-layer errors */ }
      }
      if(!out.length){
        const fallback = await queryLotPlanFallback(lot, plan);
        if(fallback?.length) out.push(...fallback);
      }
      return out;
    }

    async function focusOnLotPlan(lot, plan){
      if(!lot || !plan) return false;
      try{
        showLoading(true);
        await mapStartupReady;
        await view.when();
        const lotTrim = String(lot).trim();
        const planTrim = String(plan).trim();
        console.log("[LotPlan] searching", lotTrim, planTrim);

        const pickBest = hits=>{
          if(!hits || !hits.length) return null;
          return hits.find(r=>isExactLotPlan(r.feature, lotTrim, planTrim)) || null;
        };

        // Try fallback first (statewide cadastre)
        const fb = await queryLotPlanFallback(lotTrim, planTrim);
        const fbBest = pickBest(fb);
        if(fbBest){
          let feat = fbBest.feature;
          if(feat?.geometry && (feat.geometry.type==="point" || feat.geometry.type==="multipoint")){
            const p = await findParcelAtPoint(feat.geometry);
            if(p) feat = p;
          }
          await focusOnParcelFeature(feat,{shouldZoom:true});
          return true;
        }

        const layerHits = await queryLotPlanAcrossLayers(lotTrim, planTrim);
        if(layerHits && layerHits.length){
          const bestLayer = pickBest(layerHits);
          if(bestLayer){
            let feat = bestLayer.feature;
            if(feat?.geometry && (feat.geometry.type==="point" || feat.geometry.type==="multipoint")){
              const p = await findParcelAtPoint(feat.geometry);
              if(p) feat = p;
            }
            await focusOnParcelFeature(feat,{shouldZoom:true});
            return true;
          }
        }

        console.warn("[LotPlan] no matching hits for", lotTrim, planTrim);
        return false;
      }catch(err){
        console.warn("focusOnLotPlan error:", err);
        return false;
      }finally{
        showLoading(false);
      }
    }

    const lotPlanSource = {
      name: "Lot/Plan (QLD)",
      placeholder: "12/SP12345 or 'Lot 12 on SP12345'",
      getSuggestions: async (params)=>{
        const raw = params?.suggestTerm || params?.searchTerm || params?.text || search?.viewModel?.searchTerm || "";
        const p = parseLotPlan(raw);
        if(!p) return [];
        return [{ key: p.lot+"/"+p.plan, text: "Lot "+p.lot+" on "+p.plan, sourceIndex: 0 }];
      },
      getResults: async (params)=>{
        let txt = params?.text || params?.searchTerm || params?.suggestResult?.text || search?.viewModel?.searchTerm || "";
        if(params.suggestResult && params.suggestResult.key) txt = params.suggestResult.key;
        const p = parseLotPlan(txt);
        if(!p) return [];
        await mapStartupReady;
        const matches = await queryLotPlanAcrossLayers(p.lot, p.plan);
        return matches.map((m)=>({
          name: "Lot "+p.lot+" on "+p.plan+" — "+(m.layer.title||"Parcels"),
          feature: m.feature,
          extent: m.feature?.geometry?.extent
        }));
      },
      zoomScale: 1000
    };

    const MBRC_STREET_TYPE_TOKENS=new Set([
      "ALLEY","AVENUE","BOULEVARD","BYPASS","CIRCUIT","CLOSE","COURT","CRESCENT",
      "DRIVE","ESPLANADE","EXPRESSWAY","FREEWAY","GARDENS","GLEN","GRANGE","HIGHWAY",
      "LANE","MEWS","PARADE","PARKWAY","PLACE","PLAZA","PROMENADE","QUAY","RISE","ROAD",
      "SQUARE","STREET","TERRACE","TRACK","TRAIL","VIEW","VISTA","WALK","WAY"
    ]);
    async function queryMbrcAddressMatches(term,{returnGeometry=false}={}){
      await mbrcAddressLayer.load();
      const fieldMap=new Map((mbrcAddressLayer.fields||[]).map(f=>[String(f.name||"").toLowerCase(),String(f.name||"")]));
      const fullAddressFields=["address","address_standard","address_std","street_full"]
        .map(name=>fieldMap.get(name))
        .filter(Boolean);
      if(!fullAddressFields.length) return [];

      const normalizedTokens=propertySearchTokens(term);
      const serverTokens=normalizedTokens.filter(token=>!MBRC_STREET_TYPE_TOKENS.has(token));
      if(!serverTokens.length) return [];
      const where=fullAddressFields.map(field=>{
        const fieldExpr=`UPPER(${sqlField(field)})`;
        return `(${serverTokens.map(token=>`${fieldExpr} LIKE '%${escSQL(token)}%'`).join(" AND ")})`;
      }).join(" OR ");
      const query=await mbrcAddressLayer.queryFeatures({
        where,
        outFields:returnGeometry?["*"]:[...new Set([...fullAddressFields,"OBJECTID","LOT","PLAN_"])],
        returnGeometry,
        num:100
      });
      const addressField=fullAddressFields[0];
      return (query.features||[])
        .map(feature=>{
          const address=String(feature.attributes?.[addressField]||"").trim();
          const score=scorePropertyAddressMatch(term,address,{allowLastTokenPrefix:true});
          return {feature,address,score};
        })
        .filter(match=>match.address && match.score>0)
        .sort((left,right)=>right.score-left.score || left.address.localeCompare(right.address));
    }

    const addressSource = {
      name: "Addresses (MBRC)",
      placeholder: "Search address",
      getSuggestions: async (params)=>{
        const term=(params?.suggestTerm||params?.searchTerm||params?.text||search?.viewModel?.searchTerm||"").trim();
        if(!term || term.length<3) return [];
        const matches=await queryMbrcAddressMatches(term);
        const seen=new Set();
        return matches.filter(match=>{
          const key=propertySearchTokens(match.address).join(" ");
          if(seen.has(key)) return false;
          seen.add(key);
          return true;
        }).slice(0,10).map(match=>({key:match.address,text:match.address,sourceIndex:1}));
      },
      getResults: async (params)=>{
        const term=(params?.suggestResult?.key||params?.suggestResult?.text||params?.text||params?.searchTerm||search?.viewModel?.searchTerm||"").trim();
        if(!term) return [];
        const matches=await queryMbrcAddressMatches(term,{returnGeometry:true});
        return matches.slice(0,25).map(match=>({
          name:match.address,
          feature:match.feature,
          extent:match.feature?.geometry?.extent
        }));
      }
    };
    search.sources = [lotPlanSource, addressSource];
    search.activeSourceIndex = 0;

    try{
      search.viewModel?.watch("searchTerm", (term)=>{
        if(parseLotPlan(term)){
          search.activeSourceIndex = 0;
        }else{
          search.activeSourceIndex = 1;
        }
      });
    }catch{}

    wireSearchResultSelection(search, async (mapPoint,{searchResult})=>{
      const hint = searchResult?.feature?.attributes?.Match_addr
        || searchResult?.feature?.attributes?.LongLabel
        || searchResult?.feature?.attributes?.Address
        || searchResult?.feature?.attributes?.address
        || searchResult?.name;
      await selectParcelAtPoint(mapPoint,{hintAddress:hint,searchResult});
    });
