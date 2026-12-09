// Extracted from NSC.html. Keep this file as the independent page brain for NSC.
import {
  $,
  addCorsHosts,
  attrEsc,
  applyReportMapScale,
  applyTransportNoiseCorridorFeatureFilter,
  addTriggeredStateHeritageReportSection,
  backgroundFactor,
  composeLandscapePropertyReport,
  queryQueenslandCadastralData,
  checkToken,
  formatRemaining,
  getReportMapScale,
  getQueryParam,
  htmlEsc,
  installLiveMeasurementTool,
  isLiveMeasurementActive,
  ensureQueenslandStateBushfireLayer,
  isQueenslandStateBushfireLayer,
  scheduleQueenslandStateBushfireLayer,
  scheduleQueenslandStateHeritageLayer,
  organizePlanningSchemeLayers,
  initPodUpload,
  isQueenslandFfdiLayer,
  loadPaymentUrl,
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
  sleep,
  slug,
  prepareNativeParcelReferences,
  wireSearchResultSelection,
  withSatelliteBasemap
} from "../council-hub.js?v=20261113-live-measurement";
    /* ---------------- ArcGIS imports ---------------- */
    import Portal from "https://js.arcgis.com/4.30/@arcgis/core/portal/Portal.js";
    import WebMap from "https://js.arcgis.com/4.30/@arcgis/core/WebMap.js";
    import MapView from "https://js.arcgis.com/4.30/@arcgis/core/views/MapView.js";
    import Graphic from "https://js.arcgis.com/4.30/@arcgis/core/Graphic.js";
    import GraphicsLayer from "https://js.arcgis.com/4.30/@arcgis/core/layers/GraphicsLayer.js";
    import FeatureLayer from "https://js.arcgis.com/4.30/@arcgis/core/layers/FeatureLayer.js";
    import GroupLayer from "https://js.arcgis.com/4.30/@arcgis/core/layers/GroupLayer.js";
import Search from "https://js.arcgis.com/4.30/@arcgis/core/widgets/Search.js";
    import Expand from "https://js.arcgis.com/4.30/@arcgis/core/widgets/Expand.js";
    import ScaleBar from "https://js.arcgis.com/4.30/@arcgis/core/widgets/ScaleBar.js";
    import Home from "https://js.arcgis.com/4.30/@arcgis/core/widgets/Home.js";
    import LayerList from "https://js.arcgis.com/4.30/@arcgis/core/widgets/LayerList.js";
    import Legend from "https://js.arcgis.com/4.30/@arcgis/core/widgets/Legend.js";
    import BasemapGallery from "https://js.arcgis.com/4.30/@arcgis/core/widgets/BasemapGallery.js";
    import Fullscreen from "https://js.arcgis.com/4.30/@arcgis/core/widgets/Fullscreen.js";
    import * as reactiveUtils from "https://js.arcgis.com/4.30/@arcgis/core/core/reactiveUtils.js";
    import * as geometryEngine from "https://js.arcgis.com/4.30/@arcgis/core/geometry/geometryEngine.js";
    import * as symbolUtils from "https://js.arcgis.com/4.30/@arcgis/core/symbols/support/symbolUtils.js";
    import * as locator from "https://js.arcgis.com/4.30/@arcgis/core/rest/locator.js";
    import esriConfig from "https://js.arcgis.com/4.30/@arcgis/core/config.js";
    import esriRequest from "https://js.arcgis.com/4.30/@arcgis/core/request.js";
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
    const NOOSA=[152.9555276439819,-26.38629454957396];
    const QUERY_TIMEOUT_MS=5000;
    const RENDER_TIMEOUT_MS=10000;
    const SCREENSHOT_TIMEOUT_MS=25000;
    const BLANK_PNG="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAAWgmWQ0AAAAASUVORK5CYII=";
    const M2="m²";

    // “3 houses out”
    const HOUSES_OUT = 3;
    const HOUSE_LOT_METERS = 25;
    const SCREEN_BUFFER_METERS = HOUSES_OUT * HOUSE_LOT_METERS;
    const SHOT_SIZE = { width: 1920, height: 1350 };

    /* ---- CORS allow-list for address queries (added Noosa domains) ---- */
    const CORS_HOSTS = [
      "www.arcgis.com",
      "services.arcgis.com",
      "gisservices.information.qld.gov.au",
      "gis.brisbane.qld.gov.au",
      "maps.moretonbay.qld.gov.au",
      // Noosa
      "maps.noosa.qld.gov.au",
      "gis.noosa.qld.gov.au",
      "arcgis.noosa.qld.gov.au"
    ];
    addCorsHosts(esriConfig, CORS_HOSTS);
    function ensureCorsHost(url){
      try{
        const host=new URL(url).host;
        if(!host) return;
        const arr=esriConfig.request.corsEnabledServers;
        if(!arr.includes(host)) arr.push(host);
      }catch{}
    }

    /* ---------------- Small helpers ---------------- */
    const withTimeout=async(promise,ms,label)=>{
      let timer;
      try{
        return await Promise.race([
          promise,
          new Promise((_,reject)=>{ timer=setTimeout(()=>reject(new Error(label||"timeout")),Math.max(0,Math.round(ms*backgroundFactor()))); })
        ]);
      }finally{
        clearTimeout(timer);
      }
    };
    const waitViewIdle=async(extra=240)=>{
      try{ await withTimeout(reactiveUtils.whenOnce(()=>!view.updating),RENDER_TIMEOUT_MS,"view idle"); }catch{}
      await raf();
      await sleep(extra*backgroundFactor());
    };
    /* ---------------- Access gate ---------------- */
    const accessState = {
      key: null,
      expiresAt: null,
      active: false,
      accessType: null,
      paymentUrl: null
    };

    const PAYMENT_FALLBACK_URL = "https://buy.stripe.com/14AbJ1b6u3gta9J4g97ss0H";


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
        const returnPath = "NSC.html";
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
        return;
      }

      accessState.active = true;
      accessState.accessType = result.accessType || "paid";
      accessState.expiresAt = result.expiresAt;
      setGateVisible(false);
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
        return;
      }
      try{
        await fetch(`/api/finalise-token?key=${encodeURIComponent(accessState.key)}`, { method: "POST" });
      }catch{}
      accessState.active = false;
      setGateMessage("Payment required", "Access used. Please purchase again to continue.");
      setGateVisible(true);
    };

    initAccessGate();

    function framedExtent(geom){
      try{
        const b=geometryEngine.buffer(geom,SCREEN_BUFFER_METERS,"meters");
        return (b&&b.extent)?b.extent:(geom&&geom.extent);
      }catch{return geom && geom.extent;}
    }
    let lastFittedReportScale=REPORT_MAP_SCALE;
    async function withViewOnGeom(geom,fn){
      const vp=view.viewpoint?.clone?.();
      try{
        const target=geom?.extent ? framedExtent(geom) : geom;
        lastFittedReportScale=await applyReportMapScale(view,geom,waitViewIdle,target);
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

    /* ---------------- Map & rules ---------------- */
    const portal=new Portal({url:"https://www.arcgis.com",authMode:"anonymous"});
    // Switched to Noosa WebMap item-id
    let webmap=new WebMap({portalItem:{id:"eb351c49923b4c50ad1989938e077b17",portal}});
    const selLayer=new GraphicsLayer({listMode:"hide"}); webmap.add(selLayer);
    const NOOSA_PLANNING_SERVICE_URL="https://services3.arcgis.com/bMcI7aKgIy0360Q8/arcgis/rest/services/Noosa_Overlays_WFL1/FeatureServer";
    const NOOSA_PLANNING_LAYERS=[
      [0,"Coastal Building Line"],
      [1,"Waterways"],
      [2,"Vegetation"],
      [3,"Gas Pipeline Corridor"],
      [4,"Coastal Protection"],
      [5,"Biodiversity"],
      [6,"Flooding and Inundation"],
      [7,"Riparian Buffer Area"],
      [8,"Character Area"],
      [9,"Local Heritage Place"],
      [10,"Bushfire Hazard"],
      [11,"State Heritage Place"],
      [12,"Landslide Hazard"],
      [13,"Environmental Values"],
      [14,"Regulated Vegetation"],
      [15,"Land Subject to Acid Sulfate Soil"],
      [16,"Agricultural Land Conservation"],
      [17,"Resource Processing"],
      [18,"Mining Leases"],
      [19,"Resource Separation"],
      [20,"Precinct"],
      [21,"Noosa Business Centre"],
      [22,"Urban Area Boundary"],
      [23,"Local Plan Boundary"],
      [24,"Zoning"]
    ];
    function normaliseArcgisLayerUrl(url){
      return String(url||"").replace(/\/+$/,"").toLowerCase();
    }
    function collectOperationalLayerUrls(root,out=new Set()){
      if(!root) return out;
      const url=normaliseArcgisLayerUrl(root.url);
      if(url) out.add(url);
      const children=(root.layers?.toArray?.()??root.layers)||(root.sublayers?.toArray?.()??root.sublayers)||[];
      for(const child of children) collectOperationalLayerUrls(child,out);
      return out;
    }
    function collectOperationalLayers(root,out=[]){
      if(!root) return out;
      const children=(root.layers?.toArray?.()??root.layers)||(root.sublayers?.toArray?.()??root.sublayers)||[];
      for(const child of children){
        out.push(child);
        collectOperationalLayers(child,out);
      }
      return out;
    }
    function findNoosaPlanningGroup(){
      const roots=webmap.layers?.toArray?.()||[];
      return roots.find(layer=>layer?.type==="group" && /planning\s*scheme/i.test(String(layer.title||"")))||null;
    }
    function ensureNoosaPlanningLayers(){
      const existing=collectOperationalLayerUrls(webmap);
      const missing=NOOSA_PLANNING_LAYERS.filter(([id])=>!existing.has(normaliseArcgisLayerUrl(`${NOOSA_PLANNING_SERVICE_URL}/${id}`)));
      if(!missing.length) return [];

      let group=findNoosaPlanningGroup();
      if(!group){
        group=new GroupLayer({title:"Planning Scheme",visible:false,listMode:"show"});
        webmap.add(group);
      }
      const added=missing.map(([id,title])=>new FeatureLayer({
        url:`${NOOSA_PLANNING_SERVICE_URL}/${id}`,
        title,
        visible:false,
        listMode:"show",
        outFields:["*"]
      }));
      group.addMany(added);
      console.info(`Restored ${added.length} missing Noosa planning layer${added.length===1?"":"s"}.`);
      return added;
    }
    function ensureNoosaAcidSulfateRootLayer(){
      const acidUrl=`${NOOSA_PLANNING_SERVICE_URL}/15`;
      const exists=collectOperationalLayers(webmap).some(layer=>
        normaliseArcgisLayerUrl(layer.url)===normaliseArcgisLayerUrl(acidUrl) ||
        /land subject to acid sulfate soil/i.test(String(layer.title||""))
      );
      if(exists) return;
      webmap.add(new FeatureLayer({
        url:acidUrl,
        title:"Land Subject to Acid Sulfate Soil",
        visible:false,
        listMode:"show",
        outFields:["*"]
      }));
      console.info("Restored the Noosa acid-sulfate-soil mapping layer.");
    }
    function removeOperationalLayer(layer){
      if(!layer) return;
      const parent=layer.parent;
      try{
        if(parent && typeof parent.remove==="function") parent.remove(layer);
        else if(typeof webmap.remove==="function") webmap.remove(layer);
      }catch{}
    }
    function reconcileNoosaPlanningRepairs(repairs){
      if(!repairs?.length) return;
      const repairSet=new Set(repairs);
      const run=()=>{
        const all=collectOperationalLayers(webmap);
        for(const repair of repairs){
          if(!all.includes(repair)) continue;
          const url=normaliseArcgisLayerUrl(repair.url);
          if(!url) continue;
          const replacement=all.find(layer=>layer!==repair && !repairSet.has(layer) && normaliseArcgisLayerUrl(layer.url)===url);
          if(replacement) removeOperationalLayer(repair);
        }

        const roots=webmap.layers?.toArray?.()||[];
        const liveRepairs=repairs.filter(layer=>collectOperationalLayers(webmap).includes(layer));
        const repairGroup=liveRepairs.find(layer=>layer.parent?.type==="group")?.parent||null;
        const portalGroup=roots.find(layer=>layer?.type==="group" && layer!==repairGroup && /planning\s*scheme/i.test(String(layer.title||"")))||null;
        if(repairGroup && portalGroup){
          for(const repair of liveRepairs){
            if(repair.parent!==repairGroup) continue;
            try{
              repairGroup.remove(repair);
              // Layer 15 is absent from the saved portal group. Keep it at the
              // WebMap root so late portal-group hydration cannot overwrite it.
              if(normaliseArcgisLayerUrl(repair.url)===normaliseArcgisLayerUrl(`${NOOSA_PLANNING_SERVICE_URL}/15`)) webmap.add(repair);
              else portalGroup.add(repair);
            }catch{}
          }
          try{ if(!repairGroup.layers?.length) webmap.remove(repairGroup); }catch{}
        }

        // Once the portal item has supplied its full 24-layer set, run one more
        // completeness check. This keeps the acid-sulfate layer (service layer 15),
        // which is populated in the service but omitted from the saved WebMap item.
        const settledLayers=collectOperationalLayers(webmap);
        const portalNoosaUrls=new Set(settledLayers
          .filter(layer=>!repairSet.has(layer))
          .map(layer=>normaliseArcgisLayerUrl(layer.url))
          .filter(url=>url.startsWith(normaliseArcgisLayerUrl(NOOSA_PLANNING_SERVICE_URL)+"/")));
        if(portalNoosaUrls.size>=24){
          for(const added of ensureNoosaPlanningLayers()){
            repairs.push(added);
            repairSet.add(added);
          }
        }
      };
      run();
      const timer=setInterval(run,1000);
      setTimeout(()=>clearInterval(timer),60000);
    }
    const SPP_BUSHFIRE_LAYER_URL="https://services1.arcgis.com/vkTwD8kHw2woKBqV/arcgis/rest/services/WOS_PIB/FeatureServer/0";
    const sppBushfireRenderer={
      type:"unique-value",
      field:"CLASS",
      defaultSymbol:{type:"simple-fill",color:[0,0,0,0],outline:{color:[120,120,120,0.35],width:0.5}},
      uniqueValueInfos:[
        {value:"Very High Potential Bushfire Intensity",label:"Very High Potential Bushfire Intensity",symbol:{type:"simple-fill",color:[115,0,0,0.58],outline:{color:[115,0,0,0.9],width:0.8}}},
        {value:"High Potential Bushfire Intensity",label:"High Potential Bushfire Intensity",symbol:{type:"simple-fill",color:[230,0,0,0.5],outline:{color:[204,0,0,0.85],width:0.8}}},
        {value:"Medium Potential Bushfire Intensity",label:"Medium Potential Bushfire Intensity",symbol:{type:"simple-fill",color:[255,170,0,0.42],outline:{color:[214,132,0,0.8],width:0.8}}},
        {value:"Potential Impact Buffer",label:"Potential Impact Buffer",symbol:{type:"simple-fill",style:"forward-diagonal",color:[255,255,255,0],outline:{color:[230,76,0,0.9],width:1}}}
      ]
    };
    const sppBushfireLayer=new FeatureLayer({url:SPP_BUSHFIRE_LAYER_URL,title:"Bushfire - State SPP",listMode:"show",visible:false,opacity:0,minScale:0,maxScale:0,outFields:["OBJECTID","CLASS"],objectIdField:"OBJECTID",geometryType:"polygon",spatialReference:{wkid:102100},popupEnabled:false,renderer:sppBushfireRenderer});
    const sppBushfireDrawLayer=new GraphicsLayer({listMode:"hide",visible:false});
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

    const view=new MapView({container:"viewDiv",map:webmap,center:NOOSA,zoom:17,constraints:{snapToZoom:false}});
    function sppBushfireGraphicSymbol(className){
      const cls=String(className||"");
      if(cls==="Very High Potential Bushfire Intensity") return {type:"simple-fill",color:[115,0,0,0.58],outline:{color:[115,0,0,0.9],width:0.8}};
      if(cls==="High Potential Bushfire Intensity") return {type:"simple-fill",color:[230,0,0,0.5],outline:{color:[204,0,0,0.85],width:0.8}};
      if(cls==="Medium Potential Bushfire Intensity") return {type:"simple-fill",color:[255,170,0,0.42],outline:{color:[214,132,0,0.8],width:0.8}};
      if(cls==="Potential Impact Buffer") return {type:"simple-fill",style:"forward-diagonal",color:[255,255,255,0],outline:{color:[230,76,0,0.9],width:1}};
      return {type:"simple-fill",color:[0,0,0,0],outline:{color:[120,120,120,0.35],width:0.5}};
    }
    let sppBushfireRefreshTimer=0;
    let sppBushfireRefreshRun=0;
    function scheduleSppBushfireRefresh(delay=220){
      clearTimeout(sppBushfireRefreshTimer);
      sppBushfireRefreshTimer=setTimeout(()=>{ refreshSppBushfireGraphics(); },delay);
    }
    async function refreshSppBushfireGraphics(){
      const run=++sppBushfireRefreshRun;
      try{
        const on=!!sppBushfireLayer.visible;
        try{ sppBushfireDrawLayer.visible=on; }catch{}
        if(!on){ try{ sppBushfireDrawLayer.removeAll(); }catch{} return; }
        await sppBushfireLayer.when();
        if(!view?.extent) return;
        const q=sppBushfireLayer.createQuery();
        q.geometry=view.extent.clone ? view.extent.clone() : view.extent;
        q.spatialRelationship="intersects";
        q.returnGeometry=true;
        q.outFields=["CLASS"];
        q.outSpatialReference=view.spatialReference;
        q.num=1800;
        const res=await sppBushfireLayer.queryFeatures(q);
        if(run!==sppBushfireRefreshRun) return;
        sppBushfireDrawLayer.removeAll();
        (res.features||[]).forEach(f=>{
          sppBushfireDrawLayer.add(new Graphic({geometry:f.geometry,attributes:f.attributes,symbol:sppBushfireGraphicSymbol(f.attributes?.CLASS)}));
        });
        console.info("SPP bushfire graphics drawn",(res.features||[]).length);
      }catch(e){
        console.warn("SPP bushfire graphics failed",e);
      }
    }
    try{ sppBushfireLayer.watch("visible",on=>{ if(on) scheduleSppBushfireRefresh(0); else{ sppBushfireDrawLayer.visible=false; sppBushfireDrawLayer.removeAll(); } }); }catch{}
    try{ view.watch("stationary",stationary=>{ if(stationary && sppBushfireLayer.visible) scheduleSppBushfireRefresh(180); }); }catch{}

    const inText=(t,p="")=>String(t||"")+" "+String(p||"");
    const isDNT=(title,id="",tags=[])=>{const t=String(title||""); const i=String(id||""); const tag=(tags||[]).join("|"); return /do[\s-]*not[\s-]*touch/i.test(t)||/do[\s-]*not[\s-]*touch/i.test(i)||/do[\s-]*not[\s-]*touch/i.test(tag);};
    const isUtility=(title,id="",tags=[])=>/\b(utilit(y|ies)|power|electric|telecom|gas|water|sewer|storm[-\s]?water|reticulation|service)\b/i.test(inText(title,id)+" "+(tags||[]).join(" "));
    const isWaterOrSewer=(path)=>/\b(water|sewer|storm[\s-]*water|drainage|watercourse)\b/i.test(String(path||""));
    const isAcid=(t,p="")=>/\bacid\b/i.test(inText(t,p));
    const isTransport=(t,p="")=>/\b(transport|road|rail|corridor|traffic|cycle|bikeway|pedestrian|carpark|parking|transit|bus|ferry)\b/i.test(inText(t,p));
    const isAir=(t,p="")=>/\b(air\s*quality|air-quality|air|pollution)\b/i.test(inText(t,p));
    const isNoise=(t,p="")=>/\b(noise|acoustic|transport.*noise.*corridor|tnc)\b/i.test(inText(t,p));
    const isZoning=(t,p="")=>/\b(zoning|zone|zones)\b/i.test(inText(t,p));
    const isBushfire=(t,p="")=>/\b(bush[-\s]?fire|bushfire|bush\s*fire|wild[-\s]?fire|fire\s*hazard)\b/i.test(inText(t,p));

    const kidsOf=n=>(n.layers?.toArray?.()??n.layers)||(n.sublayers?.toArray?.()??n.sublayers)||[];
        const nodePath=n=>{const bits=[]; let cur=n; while(cur){bits.unshift(cur.title||cur.id||"node"); cur=cur.parent;} return bits.join(" / ");};
    const ALWAYS_ON_IDS=new Set();
    const utilityVisSnapshot=new Map();
    let utilitiesToggleState=false;
    let utilToggleBtn=null;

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
        if(underDNT||!("visible" in n)) return;
        const t=n.title||"", p=nodePath(n), tg=n.portalItem?.tags||[];
        if(isUtility(t,n.id,tg)||isWaterOrSewer(p)) nodes.push(n);
      });
      return nodes;
    }
    function updateUtilityToggleLabel(){
      const btn=utilToggleBtn||document.getElementById("btnUtilityToggleMap");
      if(!btn) return;
      const on=utilitiesToggleState;
      btn.setAttribute("title",on?"Hide utilities":"Show utilities");
      btn.setAttribute("aria-pressed",String(on));
      btn.classList.toggle("active",on);
    }
    function setUtilitiesVisible(on){
      const nodes=getUtilityNodes();
      if(on){
        utilityVisSnapshot.clear();
        nodes.forEach(n=>{
          if(!utilityVisSnapshot.has(n)) utilityVisSnapshot.set(n,!!n.visible);
          try{ n.visible=true; }catch{}
          try{ n.listMode="show"; }catch{}
          let p=n.parent;
          while(p){ if("visible" in p){ try{ p.visible=true; }catch{} } p=p.parent; }
        });
      }else{
        nodes.forEach(n=>{
          const prev=utilityVisSnapshot.has(n)?utilityVisSnapshot.get(n):false;
          try{ n.visible=prev; }catch{}
        });
      }
      utilitiesToggleState=on;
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

    function keepOnHidden(node){ if(keepLegacyBushfireHidden(node)) return; if("visible"in node){try{node.visible=true;}catch{}} if("listMode"in node){try{node.listMode="hide";}catch{}} try{node.minScale=0;node.maxScale=0;}catch{} if(node.type==="sublayer"){ try{ node.updateFromJSON({minScale:0,maxScale:0}); }catch{} } let p=node.parent; while(p){ if("visible"in p){try{p.visible=true;}catch{}} p=p.parent; } }
    function startHidden(node){ if(keepLegacyBushfireHidden(node)) return; if(isSppBushfireLayer(node)) return; if(keepPropertyBoundaryVisible(node)) return; if("visible"in node){try{node.visible=false;}catch{}} if("listMode"in node){try{node.listMode="show";}catch{} }}
    function enforceOverlayRules(){ walkAny(webmap,(node,underDNT)=>{ if(node.type==="graphics"){try{node.listMode="hide";}catch{} return;} if(!("visible"in node)) return; underDNT?keepOnHidden(node):startHidden(node); }); }
    ;[300,900,1800,3500].forEach(ms=> setTimeout(async()=>{ try{await mapStartupReady; ensureSppBushfireLayer(); enforceOverlayRules();}catch{} },ms));
    const mapStartupReady=(async()=>{
      showLoading(true);
      try{
        // Load the WebMap definition without making every optional child service a
        // prerequisite. One unavailable hazard layer must not discard all Noosa data.
        await webmap.load();
        try{
          await webmap.loadAll();
        }catch(layerError){
          // Keep the WebMap and every service that did load. FFDI/SPP availability
          // must not collapse the entire Noosa map to an empty basemap.
          console.warn("Some optional Noosa map layers are unavailable; keeping the remaining mapping data",layerError);
        }
        reconcileNoosaPlanningRepairs(ensureNoosaPlanningLayers());
        ensureSppBushfireLayer();
        enforceOverlayRules();
      }catch(e){
        console.warn("Noosa WebMap definition failed; using a local planning-layer fallback",e);
        webmap=new WebMap({basemap:"streets-vector"});
        webmap.add(selLayer);
        reconcileNoosaPlanningRepairs(ensureNoosaPlanningLayers());
        webmap.add(sppBushfireLayer);
        webmap.add(sppBushfireDrawLayer);
        view.map=webmap;
        enforceOverlayRules();
      }finally{
        showLoading(false);
      }
    })();
    mapStartupReady.then(()=>{
      // ArcGIS hydrates portal groups asynchronously and can replace their child
      // collection after loadAll() rejects. Recheck the one portal-omitted layer
      // briefly and keep its repair at the stable WebMap root.
      ensureNoosaAcidSulfateRootLayer();
      const acidLayerRepairTimer=setInterval(ensureNoosaAcidSulfateRootLayer,2000);
      setTimeout(()=>clearInterval(acidLayerRepairTimer),60000);
    }).catch(()=>{});
view.ui.add(new Home({view}),"top-left");
    view.ui.add(new ScaleBar({view,unit:"metric"}),"bottom-left");
    installLiveMeasurementTool(view,{arcgisVersion:"4.30"});
    const layerList=new LayerList({view,listItemCreatedFunction(e){
      const item=e.item, node=item.sublayer||item.layer;
      if(!node) return;
      if(isQueenslandStateBushfireLayer(node)){ try{node.listMode="show";}catch{} item.panel={content:"legend",open:false}; return; }
      if(keepLegacyBushfireHidden(node)){ item.visible=false; item.panel=null; return; }
      if(node.type==="graphics"){ item.visible=false; item.panel=null; try{node.listMode="hide";}catch{} return; }
      let cur=node, inDNT=false;
      while(cur){ const t=cur.title||"", i=cur.id||"", tg=cur.portalItem?.tags||[]; if(isDNT(t,i,tg)){ inDNT=true; break; } cur=cur.parent; }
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

    view.when(()=>{
      utilToggleBtn=(()=>{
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
      view.ui.add(utilToggleBtn,{position:"top-right",index:2});
    });


    view.ui.add(new Expand({view,content:new Legend({view}),expandIconClass:"esri-icon-legend"}),"top-right");
    view.ui.add(new Expand({view,content:new BasemapGallery({view}),expandIconClass:"esri-icon-basemap"}),"top-right");
    view.ui.add(new Fullscreen({view}),"top-right");

    /* --- Search widget (address + Lot/Plan) --- */
    const search=new Search({
      view,
      includeDefaultSources:true,
      popupEnabled:true,
      allPlaceholder:"Search address or Lot/Plan (e.g., 12/SP12345)"
    });
    view.ui.add(search,{position:"top-right",index:0});

    /* ---------------- Status ---------------- */
    view.watch("extent",()=>{ const c=view.center; setText("statusCoords",`Coords: ${c.longitude.toFixed(5)}, ${c.latitude.toFixed(5)}`); setText("statusZoom",`Zoom: ${view.zoom.toFixed(1)}`); setText("statusScale",`Scale: 1:${Math.round(view.scale)}`); });

    /* ---------------- Parcel selection ---------------- */
    const parseNumberLike=raw=>{ if(raw==null) return null; let s=String(raw).trim(); if(!s) return null; const hasHA=/(^|[^a-z])ha([^a-z]|$)/i.test(s)||/\bhectare(s)?\b/i.test(s); s=s.replace(/,/g,"").replace(/square\s*met(re|er)s?/ig,"").replace(/m2|m\u00B2|sqm|sq\.?m/ig,"").trim(); let n=parseFloat(s); if(isNaN(n)) return null; if(hasHA) n*=10000; return n; };
    function getLotAreaSqm(attrs){ const strong=["LOT_AREA_M2","LOT_SIZE_M2","LOT_SIZE_SQM","LOT_AREA_SQM","AREA_SQM","SITE_AREA_SQM","LAND_AREA_SQM","LOT_AREA","LOT_SIZE","SITE_AREA","LAND_AREA","AREA_M2","AREA (M2)","AREA(M2)","AREA_M^2","AREA_HA","HECTARES"]; for(const k of strong){ const v=k in attrs?parseNumberLike(attrs[k]):null; if(v!=null){ if(v>0&&v<50&&(k==="AREA_HA"||k==="HECTARES")) return v*10000; return v; } } for(const k2 in attrs){ const v2=attrs[k2]; if(/(lot|site|land).*area/i.test(k2)||/area.*(sqm|m2|m\^2|square)/i.test(k2)||(/(lot|site).*size/i.test(k2))){ const val=parseNumberLike(v2); if(val) return val; } } return null; }
    function parseParcelMeta(attrs){ const keys=rx=>Object.keys(attrs).find(k=>rx.test(k)); const lot=attrs["LOT"]??attrs["LOTNO"]??attrs["LOT_NO"]??attrs["LOTNUMBER"]??(keys(/^lot[\w_]*$/i)&&String(attrs[keys(/^lot[\w_]*$/i)])); const plan=attrs["PLAN"]??attrs["PLANNO"]??attrs["PLAN_NO"]??(keys(/^plan[\w_]*$/i)&&String(attrs[keys(/^plan[\w_]*$/i)])); let lotplan=attrs["LOT_PLAN"]??attrs["LOT_PLAN_NO"]??attrs["LOTPLAN"]??attrs["LOTPLAN_NO"]??attrs["LOTPLAN_TXT"]??attrs["LOT_PLAN_TXT"]??attrs["LOT_PLAN_TEXT"]??attrs["LOTPLAN_TEXT"]; if(!lotplan && lot && plan) lotplan=lot+"/"+plan; if(!lotplan){ for(const key in attrs){ const s=String(attrs[key]||"").toUpperCase(); const m=s.match(/\b(\d+)\s*\/\s*([A-Z]{1,4}\s*\d+)\b/); if(m){ lotplan=m[1]+"/"+m[2].replace(/\s+/g,""); break; } } } return {lot,plan,lotplan}; }
    const geomAreaSqmSafe=g=>{ try{ const a=Math.abs(geometryEngine.planarArea(g,"square-meters")||0); return a>0?a:null; }catch{ return null; } };

    function smartJoin(parts){ return parts.filter(Boolean).join(" ").replace(/\s+/g," ").trim(); }
    const _get = (o, ks) => { for (const k of ks) if (k in o && String(o[k] ?? "").trim()) return String(o[k]).trim(); return null; };

    function parseCouncil(attrs){
      if(!attrs) return null;
      const first=(...keys)=>{ for(const k of keys){ if(k in attrs){ const v=String(attrs[k]??"").trim(); if(v) return v; } } return null; };
      return first("COUNCIL","COUNCIL_NAME","LGA","LGA_NAME","LOCAL_GOVERNMENT_AREA","AUTHORITY","ADMIN_BODY") || "Noosa Shire Council";
    }

    /* ===== Robust Address Resolver ===== */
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
      "LOT_PLAN","LOT_PLAN_NO","LOTPLAN","LOTPLAN_NO","LOTPLAN_TXT","LOT_PLAN_TXT","LOT_PLAN_TEXT","LOTPLAN_TEXT"
    ];

    function _pick(attrs, keys){
      for(const k of keys){
        if(k in attrs){
          const v = String(attrs[k] ?? "").trim();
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

    // Ensure suburb appears on the address line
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
      const nodes = flattenFeatureNodes().filter(n=>{
        if(keepLegacyBushfireHidden(n)) return false;
        try{ return looksLikeAddressLayer(n); }catch{return false;}
      });
      const centroid = centroidOf(lotGeom);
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
      if(ADDR_DEBUG) console.log("Address candidates:", candidates);
      return candidates.length ? candidates[0].addr : null;
    }

    async function resolveBestAddress(geom, parcelFeature){
      try{ return await resolveUniformReportAddress(geom,parcelFeature); }
      catch(error){ console.warn("Shared report address resolution failed; using NSC fallback",error); }
      let addr = parcelFeature ? parseAddress(parcelFeature.attributes||{}) : null;
      const weak = !addr || addr.trim().length<=4 || /^[A-Z]{2,3}$/.test(addr.trim());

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

      // Ensure suburb is included using the parcel's attributes when available
      addr = ensureSuburbInAddress(addr, parcelFeature?.attributes || {});
      return addr || "Address unavailable";
    }

    function flattenFeatureNodes(){ const out=[]; walkAny(view.map,(n)=>{ if(n && (n.type==="feature"||n.type==="sublayer") && (typeof n.queryFeatures==="function" || typeof n.queryFeatureCount==="function")) out.push(n); }); return out; }
    const PARCEL_FIELD_RX=/\b(LOT(?:_?PLAN)?|LOTNO|LOT_NO|LOTNUMBER|LOT_NUM|LOTNUM|PLAN|PLAN_NO|PLANNO|LOT_PLAN|LOTPLAN|LOT_PLAN_TXT|LOTPLAN_TXT|PARCEL|PARCEL_ID|PROP(?:ERTY)?_?ID?)\b/i;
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

    let lastParcelInfo={feature:null,lotText:"--",areaText:"-- "+M2,classText:"--",addressText:"--",councilText:"Noosa Shire Council"};

    function updateSummaryPanel(){
      setText("sumLot", lastParcelInfo.lotText || "--");
      setText("sumArea", lastParcelInfo.areaText || ("-- "+M2));
      setText("sumClass", lastParcelInfo.classText || "--");
      setText("sumAddress", lastParcelInfo.addressText || "--");
      setText("sumCouncil", lastParcelInfo.councilText || "Noosa Shire Council");
      showPropertyInfoPopup(view, lastParcelInfo);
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
      const council=parseCouncil(attrs) || "Noosa Shire Council";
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

    const bufferedAOIFor=(node,geom)=>{ try{ const gt=(node.geometryType||"").toLowerCase(); if(gt==="point"||gt==="multipoint"||gt==="polyline") return geometryEngine.buffer(geom,TOUCH_BUFFER_M,"meters"); }catch{} return geom; };
    async function countFeatures(node,geom){
      const g=bufferedAOIFor(node,geom);
      try{ if(typeof node.queryFeatureCount==="function"){ const c=await withTimeout(node.queryFeatureCount({geometry:g,spatialRelationship:"intersects"}),QUERY_TIMEOUT_MS,"overlay count"); return Number(c)||0; } }catch{}
      try{ if(typeof node.queryFeatures==="function"){ const q=await withTimeout(node.queryFeatures({geometry:g,spatialRelationship:"intersects",returnGeometry:false,outFields:["*"],num:1}),QUERY_TIMEOUT_MS,"overlay query"); return q.features?.length?1:0; } }catch{}
      return 0;
    }
    async function hideUnusedOverlaysFor(geom){
      const nodes=[]; walkAny(view.map,(n)=>{ if(n && (n.type==="feature"||n.type==="sublayer") && (typeof n.queryFeatures==="function" || typeof n.queryFeatureCount==="function")) nodes.push(n); });
      for(const n of nodes){
        const t=n.title||n.id||"", id=n.id||"", tg=n.portalItem?.tags||[];
        if(isDNT(t,id,tg)) continue;
        if(isUtility(t,id,tg)) continue;
        if(isWaterOrSewer(nodePath(n))) continue;
        try{ await n.load(); const cnt=await countFeatures(n,geom); if("listMode"in n) n.listMode=cnt>0?"show":"hide"; }catch{}
      }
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
      if(!node) return;
      if(keepLegacyBushfireHidden(node)) return;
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
      const rows = [];
      const nodes = flattenFeatureNodes().filter(n => !keepLegacyBushfireHidden(n) && !underDNTChain(n));

      for (const n of nodes){
        try{
          const t = n.title || "", id = n.id || "", tg = n.portalItem?.tags || [];
          const p = nodePath(n);
          if (isUtility(t,id,tg) || isWaterOrSewer(p)) continue;

          await n.load();

          const cnt = await countFeatures(n, geom);
          if (cnt <= 0) continue;

          const { items: keys } = await legendFromRendererUsingFeatures(n, geom);
          rows.push({
            title: t || "Layer",
            count: cnt,
            keys,
            node: n
          });
        }catch{
          /* ignore layer errors */
        }
      }

      if (!rows.length){
        ul.innerHTML = "<li><i>No overlays intersect this parcel.</i></li>";
        return;
      }

      ul.innerHTML = "";
      const frag = document.createDocumentFragment();
      for (const rowData of rows){
        const li = document.createElement("li");
        const titleDiv = document.createElement("div");
        titleDiv.className = "ov-title";
        titleDiv.textContent = rowData.title;
        const cntSpan = document.createElement("span");
        cntSpan.style.color = "#777";
        cntSpan.textContent = ` (${rowData.count})`;
        titleDiv.appendChild(cntSpan);
        const key = `ov-${itemIdx++}`;
        sideOverlayIndex.set(key, rowData.node);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ov-toggle";
        btn.setAttribute("data-ov-key", key);
        const visible = isNodeVisible(rowData.node);
        btn.setAttribute("aria-pressed", String(visible));
        btn.textContent = visible ? "Hide" : "Show";
        btn.setAttribute("title", visible ? "Hide overlay" : "Show overlay");
        titleDiv.appendChild(btn);
        li.appendChild(titleDiv);

        if (rowData.keys.length){
          const leg = document.createElement("div");
          leg.className = "leg";
          leg.style.marginTop = "4px";
          for (const key of rowData.keys){
            const row = document.createElement("div");
            row.className = "row";
            if (key.swatchNode instanceof HTMLElement){
              row.appendChild(key.swatchNode);
            }else if (key.swatchHTML){
              row.insertAdjacentHTML("beforeend", key.swatchHTML);
            }else{
              const span = document.createElement("span");
              span.className = "swbox";
              row.appendChild(span);
            }
            const labelSpan = document.createElement("span");
            labelSpan.textContent = key.label || "Class";
            row.appendChild(labelSpan);
            leg.appendChild(row);
          }
          li.appendChild(leg);
        }
        frag.appendChild(li);
      }
      ul.appendChild(frag);
    }

    async function selectParcelAtPoint(mapPoint,{searchResult=null}={}){
      try{
        showLoading(true);
        const searchedFeature=searchResult?.feature;
        const parcel=searchedFeature?.geometry?.type==="polygon" ? searchedFeature : await findParcelAtPoint(mapPoint);
        if(!parcel){ selLayer.removeAll(); return; }
        updateBadgesFromFeature(parcel);
        outlineSelection(parcel.geometry);
        await hideUnusedOverlaysFor(parcel.geometry);

        try{
          const addr=await resolveBestAddress(parcel.geometry, parcel);
          lastParcelInfo.addressText=addr||lastParcelInfo.addressText;
          updateSummaryPanel();
        }catch{}

        updateSideOverlaySummary(parcel.geometry);
      } finally { showLoading(false); }
    }
    view.on("click", async ev=>{
      if(isLiveMeasurementActive(view)) return;
      if(await showUtilityInfoPopup(view,ev,{enabled:utilitiesToggleState,utilityNodes:getUtilityNodes})) return;
      await selectParcelAtPoint(ev.mapPoint);
    });

    /* ---------------- Legend helpers ---------------- */
    function pictureSrcFromSymbol(symbol){
      if(!symbol || typeof symbol!=="object") return null;
      const seen=new Set();
      const queue=[symbol];
      const pickSrc=obj=>{
        if(!obj || typeof obj!=="object") return null;
        if(typeof obj.imageData==="string" && obj.imageData){
          const mime=obj.contentType||"image/png";
          return `data:${mime};base64,${obj.imageData}`;
        }
        if(typeof obj.url==="string" && obj.url) return obj.url;
        if(obj.href) return obj.href;
        if(obj.resource?.href) return obj.resource.href;
        if(obj.source?.href) return obj.source.href;
        return null;
      };
      while(queue.length){
        const cur=queue.shift();
        if(!cur || typeof cur!=="object" || seen.has(cur)) continue;
        seen.add(cur);
        const src=pickSrc(cur);
        if(src) return src;
        if(Array.isArray(cur.symbolLayers)) queue.push(...cur.symbolLayers);
        if(cur.symbol && typeof cur.symbol==="object") queue.push(cur.symbol);
      }
      return null;
    }
    function imgSwatchFromSrc(src){
      if(!src) return {html:null,node:null,usable:false};
      const safe=htmlEsc(src);
      const html=`<span class="swbox"><img alt="" src="${safe}" style="object-fit:contain;width:100%;height:100%"></span>`;
      const span=document.createElement("span");
      span.className="swbox";
      const img=document.createElement("img");
      img.alt="";
      img.src=src;
      img.style.width="100%";
      img.style.height="100%";
      img.style.objectFit="contain";
      span.appendChild(img);
      return {html,node:span,usable:true};
    }
    function emptySwatch(color="#cfcfcf"){
      const html=`<span class="swbox" style="background:${color}"></span>`;
      const span=document.createElement("span");
      span.className="swbox";
      span.style.background=color;
      return {html,node:span,usable:false};
    }
    function symbolColorCss(value,fallback="rgba(0,0,0,0)"){
      let rgba=null;
      try{ rgba=typeof value?.toRgba==="function" ? value.toRgba() : value; }catch{}
      if(!Array.isArray(rgba) && rgba && typeof rgba==="object") rgba=[rgba.r,rgba.g,rgba.b,rgba.a];
      if(!Array.isArray(rgba) || rgba.length<3) return fallback;
      const rgb=rgba.slice(0,3).map(v=>Math.max(0,Math.min(255,Math.round(Number(v)||0))));
      let alpha=rgba[3]==null ? 1 : Number(rgba[3]);
      if(alpha>1) alpha/=255;
      alpha=Math.max(0,Math.min(1,Number.isFinite(alpha)?alpha:1));
      return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
    }
    let swatchPatternSerial=0;
    function simpleSymbolSwatch(symbol){
      const json=typeof symbol?.toJSON==="function" ? symbol.toJSON() : (symbol||{});
      const type=String(symbol?.type||json.type||"").toLowerCase();
      const fill=symbolColorCss(symbol?.color||json.color);
      const outline=symbol?.outline||json.outline||{};
      const stroke=symbolColorCss(outline.color||symbol?.color||json.color,"rgba(80,80,80,1)");
      const width=Math.max(1,Math.min(3,Number(outline.width??symbol?.width??json.width)||1));
      const style=String(symbol?.style||json.style||"").toLowerCase();
      let svg="";
      if(type==="simple-fill" || type==="esrisfs"){
        const patterned=/(diagonal|cross|horizontal|vertical)/.test(style);
        const none=/none|null/.test(style);
        let pattern="";
        const patternId=`lw-pattern-${++swatchPatternSerial}`;
        if(patterned){
          const lines=[];
          if(/forward|diagonal-cross/.test(style)) lines.push('<path d="M-2 8L8-2M2 10L10 2"/>');
          if(/backward|diagonal-cross/.test(style)) lines.push('<path d="M-2-2L8 8M2-4L10 4"/>');
          if(/cross|horizontal/.test(style)) lines.push('<path d="M0 4H8"/>');
          if(/cross|vertical/.test(style)) lines.push('<path d="M4 0V8"/>');
          pattern=`<defs><pattern id="${patternId}" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="${fill}"/><g fill="none" stroke="${stroke}" stroke-width="1">${lines.join("")}</g></pattern></defs>`;
        }
        svg=`<svg viewBox="0 0 16 14" aria-hidden="true">${pattern}<rect x="1" y="1" width="14" height="12" rx="1" fill="${patterned?`url(#${patternId})`:(none?'none':fill)}" stroke="${stroke}" stroke-width="${width}"/></svg>`;
      }else if(type==="simple-line" || type==="esrisls"){
        const dash=/dash/.test(style)?"5 3":(/dot/.test(style)?"1 3":"none");
        svg=`<svg viewBox="0 0 16 14" aria-hidden="true"><line x1="1" y1="7" x2="15" y2="7" stroke="${fill}" stroke-width="${Math.max(1,Number(symbol?.width??json.width)||2)}" stroke-dasharray="${dash}" stroke-linecap="round"/></svg>`;
      }else if(type==="simple-marker" || type==="esrisms"){
        const markerStroke=symbolColorCss(outline.color,"rgba(80,80,80,1)");
        if(/square/.test(style)) svg=`<svg viewBox="0 0 16 14" aria-hidden="true"><rect x="3" y="2" width="10" height="10" fill="${fill}" stroke="${markerStroke}" stroke-width="${width}"/></svg>`;
        else if(/diamond/.test(style)) svg=`<svg viewBox="0 0 16 14" aria-hidden="true"><path d="M8 1L14 7L8 13L2 7Z" fill="${fill}" stroke="${markerStroke}" stroke-width="${width}"/></svg>`;
        else svg=`<svg viewBox="0 0 16 14" aria-hidden="true"><circle cx="8" cy="7" r="5" fill="${fill}" stroke="${markerStroke}" stroke-width="${width}"/></svg>`;
      }else{
        return null;
      }
      const html=`<span class="swbox">${svg}</span>`;
      const span=document.createElement("span");
      span.className="swbox";
      span.innerHTML=svg;
      return {html,node:span,usable:true};
    }
    async function swatchArtifacts(symbol){
      const simple=simpleSymbolSwatch(symbol);
      if(simple) return simple;
      try{
        const el=await symbolUtils.renderPreviewHTML(symbol,{size:[SWATCH_PX-2,SWATCH_PX-2]});
        const preview=el?.matches?.("canvas,img,svg") ? el : el?.querySelector?.("canvas,img,svg");
        const previewWidth=Number(preview?.width?.baseVal?.value ?? preview?.width ?? preview?.naturalWidth ?? 0);
        const previewHeight=Number(preview?.height?.baseVal?.value ?? preview?.height ?? preview?.naturalHeight ?? 0);
        // ArcGIS can return a transparent 2x2 canvas for displayed CIM symbols.
        // Treat that as a failed preview so it cannot replace a valid renderer swatch.
        if(preview?.tagName?.toLowerCase()==="canvas" && previewWidth<=2 && previewHeight<=2){
          const via=pictureSrcFromSymbol(symbol);
          return via ? imgSwatchFromSrc(via) : emptySwatch();
        }
        const wrap=document.createElement("span");
        wrap.className="swbox";
        wrap.appendChild(el);
        if(el.tagName && el.tagName.toLowerCase()==="canvas"){
          try{
            const dataUrl=el.toDataURL("image/png");
            return {html:`<span class="swbox"><img alt="" src="${dataUrl}"></span>`,node:wrap,usable:true};
          }catch{
            const via=pictureSrcFromSymbol(symbol);
            if(via){
              const img=imgSwatchFromSrc(via);
              if(img.html) return img;
            }
            return {html:null,node:wrap,usable:false};
          }
        }
        try{
          el.setAttribute("width","100%");
          el.setAttribute("height","100%");
          el.style.width="100%";
          el.style.height="100%";
        }catch{}
        return {html:`<span class="swbox">${el.outerHTML}</span>`,node:wrap,usable:true};
      }catch{
        const via=pictureSrcFromSymbol(symbol);
        if(via){
          const img=imgSwatchFromSrc(via);
          if(img.html) return img;
        }
        return emptySwatch();
      }
    }
    const guessLabelFromAttrs = attrs => {
      if (!attrs) return null;
      const patt = [
        /zone.*(name|type|desc|label|category|code)?/i,
        /(planning|scheme).*zone/i,
        /(zone|category|type|class|desc|label)/i
      ];
      for (const r of patt) {
        const k = Object.keys(attrs).find(x => r.test(x));
        if (k) {
          const v = String(attrs[k] ?? "").trim();
          if (v) return v;
        }
      }
      return null;
    };
    function getUVInfo(renderer,attrs){
      if(!renderer||!attrs) return null;
      const fields=[renderer.field||renderer.field1,renderer.field2,renderer.field3].filter(Boolean);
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
    const rendererKind=renderer=>String(renderer?.type||"").replace(/[-_]/g,"").toLowerCase();
    function rendererUsesCimSymbols(renderer){
      if(!renderer) return true;
      const symbols=[renderer.symbol,renderer.defaultSymbol];
      for(const info of (renderer.uniqueValueInfos||[])) symbols.push(info?.symbol);
      for(const info of (renderer.classBreakInfos||[])) symbols.push(info?.symbol);
      const present=symbols.filter(Boolean);
      return !present.length || present.some(symbol=>String(symbol?.type||symbol?.toJSON?.()?.type||"").toLowerCase()==="cim");
    }
    const ZONE_KEYS=["ZONE_CODE","ZONE","ZONE_NAME","ZONING","ZONE_LABEL","ZONE_DESC","ZONE_TYPE","ZONE_CATEGORY","PLANNING_ZONE"];
    const legendServiceCache=new Map();
    const serviceRendererCache=new Map();
    async function fetchServiceRenderer(layerNode){
      let url=String(layerNode?.url||"").split("?")[0].replace(/\/+$/,"");
      if(/\/(?:FeatureServer|MapServer)$/i.test(url) && layerNode?.layerId!=null && Number.isFinite(Number(layerNode.layerId))){
        url+=`/${Number(layerNode.layerId)}`;
      }
      if(!url) return null;
      if(!serviceRendererCache.has(url)){
        serviceRendererCache.set(url,(async()=>{
          try{
            ensureCorsHost(url);
            const res=await esriRequest(url,{query:{f:"json"},responseType:"json",timeout:8000});
            return res.data?.drawingInfo?.renderer||null;
          }catch{
            return null;
          }
        })());
      }
      return await serviceRendererCache.get(url);
    }
    function parseServiceLegendContext(layerNode){
      const rawUrl=String(layerNode?.url||"").split("?")[0];
      if(!rawUrl) return null;
      const m=rawUrl.match(/(.*\/(MapServer|FeatureServer))(?:\/(\d+))?\/?$/i);
      if(!m) return null;
      const servicePath=m[1];
      const serviceType=(m[2]||"").toLowerCase();
      const bases=[servicePath];
      if(serviceType==="featureserver"){
        bases.push(servicePath.replace(/FeatureServer$/i,"MapServer"));
      }
      let layerId=null;
      if(typeof layerNode.layerId==="number") layerId=layerNode.layerId;
      else{
        const urlId=m[3];
        if(urlId!=null && urlId!=="" && !Number.isNaN(Number(urlId))) layerId=Number(urlId);
      }
      const filtered=bases.filter(Boolean);
      if(!filtered.length || layerId==null) return null;
      return {baseUrls:filtered,layerId};
    }
    async function fetchLegendEntriesForLayer(layerNode){
      const ctx=parseServiceLegendContext(layerNode);
      if(!ctx) return null;
      const {baseUrls,layerId}=ctx;
      for(const baseUrl of baseUrls){
        ensureCorsHost(baseUrl);
        if(!legendServiceCache.has(baseUrl)){
          try{
            const res=await esriRequest(`${baseUrl}/legend`,{
              query:{f:"json"},
              responseType:"json",
              timeout:8000
            });
            legendServiceCache.set(baseUrl,res.data?.layers||[]);
          }catch{
            legendServiceCache.set(baseUrl,null);
          }
        }
        const layers=legendServiceCache.get(baseUrl);
        if(!layers) continue;
        const entry=layers.find(l=>Number(l.layerId)===Number(layerId));
        if(entry?.legend?.length) return entry.legend;
      }
      return null;
    }
    const normalizeLegendText=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    const stripCommonLegendWords=txt=>{
      const cleaned=normalizeLegendText(txt);
      return cleaned.replace(/\b(zone|overlay|category|area|precinct|layer|type|code|class)\b/g," ").replace(/\s+/g," ").trim();
    };
    const nearlyEqual=(a,b)=>Math.abs(Number(a)-Number(b))<1e-6;
    async function legendInfosFromLayer(layerNode){
      if(!layerNode || typeof layerNode.createLegendElement!=="function") return [];
      try{
        const result=await layerNode.createLegendElement(view);
        const infos=[];
        const collect=el=>{
          if(!el) return;
          if(Array.isArray(el.children)) el.children.forEach(collect);
          if(Array.isArray(el.elements)) el.elements.forEach(collect);
          if(Array.isArray(el.infos)) el.infos.forEach(info=>infos.push(info));
        };
        if(Array.isArray(result)) result.forEach(collect); else collect(result);
        return infos;
      }catch{
        return [];
      }
    }
    async function overwriteSwatchesFromLegendElements(layerNode,itemMap){
      const infos=await legendInfosFromLayer(layerNode);
      if(!infos.length) return false;
      const norm=normalizeLegendText;
      const labelMap=new Map();
      itemMap.forEach(item=>{
        const key=norm(item.label);
        if(key && !labelMap.has(key)) labelMap.set(key,item);
      });
      let updated=false;
      for(const info of infos){
        const key=norm(info.label);
        if(!key || !info.symbol) continue;
        const target=labelMap.get(key);
        if(!target || target.swatchUsable) continue;
        try{
          const art=await swatchArtifacts(info.symbol);
          if(!art.usable) continue;
          target.swatchHTML=art.html;
          target.swatchNode=art.node;
          target.swatchUsable=true;
          target.legendSource="element";
          updated=true;
        }catch{}
      }
      return updated;
    }
    function entryValues(entry){
      if(!entry) return [];
      const vals=[];
      if(Array.isArray(entry.values)) vals.push(...entry.values);
      if(entry.value!=null && entry.values==null) vals.push(entry.value);
      return vals;
    }
    function matchLegendEntry(entries,item){
      if(!entries||!entries.length||!item) return null;
      const labelNorm=normalizeLegendText(item.label);
      const labelClean=stripCommonLegendWords(item.label);
      if(labelNorm){
        const exact=entries.find(e=>normalizeLegendText(e.label)===labelNorm || stripCommonLegendWords(e.label)===labelNorm || stripCommonLegendWords(e.label)===labelClean);
        if(exact) return exact;
        const partial=entries.find(e=>{
          const entryNorm=normalizeLegendText(e.label);
          const entryClean=stripCommonLegendWords(e.label);
          return labelNorm.includes(entryNorm) || entryNorm.includes(labelNorm) || (labelClean && entryClean && (labelClean.includes(entryClean) || entryClean.includes(labelClean)));
        });
        if(partial) return partial;
      }
      const key=item.legendKey;
      if(key){
        if(key.type==="value" && key.value!=null){
          const target=normalizeLegendText(key.value);
          if(target){
            const byVal=entries.find(e=>entryValues(e).some(v=>normalizeLegendText(v)===target));
            if(byVal) return byVal;
          }
        }else if(key.type==="range"){
          const byRange=entries.find(e=>{
            const vals=entryValues(e);
            if(vals.length<2) return false;
            return nearlyEqual(vals[0],key.min) && nearlyEqual(vals[1],key.max);
          });
          if(byRange) return byRange;
        }
      }
      return entries[0]||null;
    }
    async function overwriteSwatchesFromServiceLegend(layerNode,itemMap){
      const entries=await fetchLegendEntriesForLayer(layerNode);
      if(!entries||!entries.length) return;
      for(const item of itemMap.values()){
        if(item.swatchUsable) continue;
        const match=matchLegendEntry(entries,item);
        const width=Number(match?.width||0), height=Number(match?.height||0);
        if(match?.imageData && !(width>0 && height>0 && width<=2 && height<=2)){
          const mime=match.contentType||"image/png";
          const dataUrl=`data:${mime};base64,${match.imageData}`;
          const sw=imgSwatchFromSrc(dataUrl);
          if(sw.html){
            item.swatchHTML=sw.html;
            item.swatchNode=sw.node;
            item.swatchUsable=true;
          }
        }
      }
    }
    function pickZoneLabel(attrs){
      if(!attrs) return null;
      const code=String(attrs.ZONE_CODE ?? attrs.ZONE ?? "").trim();
      const name=String(attrs.ZONE_NAME ?? attrs.ZONING ?? "").trim();
      if(code && name) return `${code} — ${name}`;
      for(const k of ZONE_KEYS){ const v=attrs[k]; if(v!=null && String(v).trim()) return String(v).trim(); }
      return null;
    }
    async function legendFromRendererUsingFeatures(layerNode,lotGeom,{exact=false,features=null}={}){
      const gt=(layerNode.geometryType||"").toLowerCase();
      const isZone=isZoning(layerNode.title||"",nodePath(layerNode));
      const g=(!exact && (gt==="point"||gt==="multipoint"||gt==="polyline")) ? geometryEngine.buffer(lotGeom,TOUCH_BUFFER_M,"meters") : lotGeom;
      const serviceRendererPromise=fetchServiceRenderer(layerNode);

      let feats=Array.isArray(features)?features:[];
      if(!Array.isArray(features)){
        try{
          if(exact) feats=(await queryStrictOverlayFeatureHits(layerNode,lotGeom)).features;
          else{
            const q=await layerNode.queryFeatures({geometry:g,spatialRelationship:"intersects",returnGeometry:true,outFields:["*"],maxRecordCountFactor:6});
            feats=q.features||[];
          }
        }catch{}
      }
      if(!feats.length) return {items:[]};
      if(isZone) feats=selectDominantPolygonLegendFeatures(feats,lotGeom,geometryEngine,feature=>pickZoneLabel(feature.attributes,layerNode));

      const itemMap=new Map();
      const serviceRenderer=await serviceRendererPromise;
      for(const f of feats){
        let label=isZone?pickZoneLabel(f.attributes):null;
        let legendKey=null;
        const liveRenderer=layerNode.renderer;
        const r=(serviceRenderer && rendererUsesCimSymbols(liveRenderer)) ? serviceRenderer : (liveRenderer||serviceRenderer);
        const kind=rendererKind(r);
        let rendererSymbol=null;
        if(kind==="uniquevalue"){
          const info=getUVInfo(r,f.attributes);
          if(info){
            if(!label) label=info.label ?? String(info.value ?? (info.values||[]).join(", "));
            legendKey={type:"value",value:String(info.value ?? (info.values?.[0] ?? ""))};
            rendererSymbol=info.symbol || null;
          }
        }else if(kind==="classbreaks" && r.field){
          const v=Number(f.attributes?.[r.field]);
          if(!Number.isNaN(v)){
            const info=(r.classBreakInfos||[]).find(b=>{
              const min=(b.minValue==null?-Infinity:b.minValue), max=(b.maxValue==null?Infinity:b.maxValue);
              return v>=min && v<=max;
            });
            if(info){
              if(!label) label=info.label ?? (info ? `${info.minValue ?? ""} — ${info.maxValue ?? ""}` : null);
              legendKey={type:"range",min:info.minValue,max:info.maxValue};
              rendererSymbol=info.symbol || null;
            }
          }
        }else if(kind==="simple"){
          rendererSymbol=r.symbol || null;
        }
        let sym=rendererSymbol || r?.defaultSymbol || r?.symbol || f.symbol || null;
        if(!sym){
          const gph=new Graphic({geometry:f.geometry,attributes:f.attributes,layer:layerNode});
          try{ sym=await symbolUtils.getDisplayedSymbol(gph,view); }catch{}
        }
        if(!sym) continue;
        if(!label) label=r?.label || layerNode.title || guessLabelFromAttrs(f.attributes) || "Class";
        const sw=await swatchArtifacts(sym);
        if(!itemMap.has(label)) itemMap.set(label,{label,swatchHTML:sw.html,swatchNode:sw.node,swatchUsable:sw.usable,legendKey});
      }
      return {items:[...itemMap.values()]};
    }


    async function legendFromRendererAllItems(layerNode){

      const r=(await fetchServiceRenderer(layerNode))||layerNode?.renderer;

      if(!r) return {items:[]};
      const kind=rendererKind(r);

      const itemMap=new Map();

      const pushItem=async(label,symbol)=>{
        if(!label || itemMap.has(label)) return;
        if(!symbol) return;
        const sw=await swatchArtifacts(symbol);
        itemMap.set(label,{label,swatchHTML:sw.html,swatchNode:sw.node,swatchUsable:sw.usable});
      };

      if(kind==="uniquevalue"){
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
      }else if(kind==="classbreaks"){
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

    /* ---------------- HARD-WIRED MATCHING ---------------- */
    const HARDWIRED = {
      bushfire: [
        /bush\s*fire/i, /bushfire/i, /bush-?fire/i, /wild\s*fire/i, /bpa\b/i,
        /bushfire\s*prone/i, /bushfire\s*hazard/i, /qfes/i
      ],
      noise: [
        /transport\s*noise\s*corridor/i, /tnc\b/i, /state.*road.*noise/i,
        /road.*traffic.*noise/i, /tmr.*noise/i, /acoustic.*corridor/i
      ]
    };
    function strHay(node){ return ((node.title||"")+" "+nodePath(node)+" "+(node.url||"")).toLowerCase(); }

    function leafDisplayNodes(root){
      const out=[];
      const visit=(n)=>{
        const kids=(kidsOf(n)||[]);
        if(kids.length){ kids.forEach(visit); }
        else{ if("visible" in n) out.push(n); }
      };
      visit(root);
      return out;
    }

    function collectLeafDisplayNodesByPredicate(pred, {includeDNT=false}={}){
      const out=[], seen=new Set();
      const pushUnique=(node)=>{
        if(!node || !("visible" in node)) return;
        const key=nodePath(node)||node.id||node.title||"node";
        if(seen.has(key)) return;
        seen.add(key);
        out.push(node);
      };
      walkAny(view.map,(n,underDNT)=>{
        if(!includeDNT && underDNT) return;
        const t=n.title||"", p=nodePath(n), id=n.id||"", tg=n.portalItem?.tags||[];
        if(!pred(n,t,p,id,tg)) return;
        const kids=kidsOf(n)||[];
        if(kids.length){ leafDisplayNodes(n).forEach(pushUnique); }
        else{ pushUnique(n); }
      });
      return out;
    }

    function isSppBushfireLayer(node){
      return node===sppBushfireLayer || node===sppBushfireDrawLayer || node?.parent===sppBushfireLayer || /arcgis\.spp-dams\.wspdigitaltesting\.com\/arcgis\/rest\/services\/SPP\/SPP_Data\/MapServer(?:\/77)?\b/i.test(String(node?.url||""));
    }
    function keepLegacyBushfireHidden(node){
      if(!node || isSppBushfireLayer(node) || isQueenslandStateBushfireLayer(node)) return false;
      const t=node.title||"", p=nodePath(node);
      if(!isBushfire(t,p)) return false;
      if("visible" in node){ try{ node.visible=false; }catch(e){} }
      if("listMode" in node){ try{ node.listMode="hide"; }catch(e){} }
      return true;
    }
    function getSppBushfireDisplayNode(){
      try{
        return sppBushfireLayer.findSublayerById?.(77) || sppBushfireLayer.sublayers?.find?.(s=>Number(s.id)===77) || sppBushfireLayer.sublayers?.toArray?.().find(s=>Number(s.id)===77) || sppBushfireLayer;
      }catch{ return sppBushfireLayer; }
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
        let drawHas=false;
        try{ drawHas=typeof map.layers.includes==="function" ? map.layers.includes(sppBushfireDrawLayer) : false; }catch{}
        if(!drawHas) map.add(sppBushfireDrawLayer);
        try{ map.reorder(sppBushfireLayer, Math.max(0, map.layers.length-2)); }catch{}
        try{ map.reorder(sppBushfireDrawLayer, Math.max(0, map.layers.length-1)); }catch{}
        try{ if(typeof map.layers.includes==="function" && map.layers.includes(selLayer)) map.reorder(selLayer, Math.max(0, map.layers.length-1)); }catch{}
      }catch{}
    }
    function collectLocalBushfireDisplayNodes(){
      return collectLeafDisplayNodesByPredicate((node,title,path)=>
        isBushfire(title,path) && !isSppBushfireLayer(node) && !isQueenslandStateBushfireLayer(node) && !isQueenslandFfdiLayer(node),
        {includeDNT:true}
      );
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

    /* ---------------- Screenshot plumbing ---------------- */
    function reportScaleText(scale=getReportMapScale(view)){
      return reportMapScaleText(scale);
    }
    function withReportScale(shot){
      if(shot){
        shot.reportScale=getReportMapScale(view);
        shot.scaleText=reportScaleText(shot.reportScale);
      }
      return shot;
    }
    async function takeReportScreenshot(options){
      await prepareNativeParcelReferences(view, waitViewIdle);
      const shot = await view.takeScreenshot(options);
      return withReportScale(shot);
    }
    function reportScaleHTML(shot){
      const text = shot?.scaleText || "";
      return text ? `<div class="map-scale">${htmlEsc(text)}</div>` : "";
    }
    async function reportReadyNodes(nodes){
      const ready=[];
      for(const node of [...new Set((nodes||[]).filter(Boolean))]){
        if(node.type==="graphics"){
          if((node.graphics?.length||0)>0) ready.push(node);
          continue;
        }
        if(node.loadStatus==="failed") continue;
        try{
          if(typeof node.load==="function") await withTimeout(node.load(),QUERY_TIMEOUT_MS,"report layer load");
          if(node.loadStatus!=="failed") ready.push(node);
        }catch{}
      }
      return ready;
    }
    const ancestors=node=>{const out=[]; let p=node?.parent; while(p){out.push(p); p=p.parent;} return out;};
    const owningLayer=node=>{let c=node; while(c && c.type==="sublayer") c=c.parent; return c && c.type!=="sublayer" ? c : null;};
    async function awaitRenderFor(nodes){
      const layers=[...new Set(nodes.map(n=>owningLayer(n)).filter(Boolean))];
      const views=[]; for(const L of layers){ try{views.push(await withTimeout(view.whenLayerView(L),QUERY_TIMEOUT_MS,"layer view"));}catch{} }
      if(views.length){ try{await withTimeout(reactiveUtils.whenOnce(()=>views.every(v=>v.updating===false)),RENDER_TIMEOUT_MS,"layer render");}catch{} }
      try{ await withTimeout(waitViewIdle(160),RENDER_TIMEOUT_MS,"view render"); }catch{}
    }
    async function sumCounts(nodes,geom){ let t=0; for(const n of nodes){ t+=await countFeatures(n,geom); } return t; }

    function saveVisibility(root){ const map=new Map(); walkAny(root,(n)=>{ if("visible"in n){ map.set(nodePath(n),{vis:!!n.visible,op:n.opacity,min:n.minScale,max:n.maxScale,blend:n.blendMode,labels:n.labelsVisible}); } }); return map; }
    function restoreVisibility(root,snap){ walkAny(root,(n)=>{ if("visible"in n){ const k=nodePath(n); if(snap.has(k)){ const s=snap.get(k); try{n.visible=s.vis;}catch{} if("opacity"in n && s.op!==undefined){ try{n.opacity=s.op;}catch{} } if("blendMode"in n && s.blend!==undefined){ try{n.blendMode=s.blend;}catch{} } if("labelsVisible" in n && s.labels!==undefined){ try{n.labelsVisible=s.labels;}catch{} } try{n.minScale=s.min;n.maxScale=s.max;}catch{} } } }); }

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

          const targets = present.length ? present : nodes;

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
          if(targets.some(isSppBushfireLayer)){ try{ await withTimeout(refreshSppBushfireGraphics(),QUERY_TIMEOUT_MS,"SPP bushfire"); }catch{} }
          await awaitRenderFor(targets);
          try{ await withTimeout(waitViewIdle(80),RENDER_TIMEOUT_MS,"screenshot idle"); }catch{}

          let shot=null;
          try{
            shot=await withTimeout(takeReportScreenshot({format:"png",quality:95,width:SHOT_SIZE.width,height:SHOT_SIZE.height}),SCREENSHOT_TIMEOUT_MS,"report screenshot");
          }catch(error){
            console.warn("Report screenshot skipped:",title,error);
          }
          if(!shot) return null;

          let legendGeom=lotGeom;


          if(legendUseExtent && view?.extent){ legendGeom=view.extent; }


          else if(!legendOnLot){ legendGeom=lotGeom; }

          const legendParts=[];
          for(const n of targets){
            if(underDNTChain(n) && !legendAllRendererItems && !legendIncludeHiddenNodes) continue;
            if(typeof n.queryFeatures!=="function" && typeof n.queryFeatureCount!=="function") continue;
            let res=null;
            try{
              res = legendAllRendererItems
                ? await withTimeout(legendFromRendererAllItems(n),QUERY_TIMEOUT_MS,"report legend")
                : await withTimeout(legendFromRendererUsingFeatures(n,legendGeom,{exact:legendStrictLotIntersection}),QUERY_TIMEOUT_MS,"report legend");
            }catch{}

            let items = res?.items || [];
            if(!items.length && !legendAllRendererItems && !legendStrictLotIntersection){
              try{
                const fallback=await withTimeout(legendFromRendererAllItems(n),QUERY_TIMEOUT_MS,"report legend fallback");
                items=fallback?.items||[];
              }catch{}
            }
            if(items.length){
              const inner=items.map(i=>`<div class="row">${i.swatchHTML||""}${htmlEsc(i.label||"Class")}</div>`).join("");
              legendParts.push(`<div style="margin-bottom:6px"><b>${htmlEsc(n.title||"Layer")}</b><div class="leg" style="margin-top:4px">${inner}</div></div>`);
            }
          }

          const count=await sumCounts(nodes,lotGeom);
          return {title,id:"rpt-"+slug(title),dataUrl:shot.dataUrl,scaleText:shot.scaleText,legendHTML:legendParts.join(""),count,overlayLayers:targets.map(n=>String(n?.title||"").trim()).filter(Boolean)};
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
      const fallbackShot=baseShot||{dataUrl:BLANK_PNG,scaleText:reportScaleText(lastFittedReportScale)};
      try{
        const prepared = await prepareMandatoryOverlayReportSection(view.map,title,collectorFn,{geometry:geom});
        const nodes = await reportReadyNodes(prepared.nodes);
        if(nodes.length){
          const restoreTncFilter=applyTransportNoiseCorridorFeatureFilter(nodes,prepared.captureOptions?.tncObjectIdsByNode);
          const s = await screenshotFor(nodes, title, geom, false, prepared.captureOptions).finally(restoreTncFilter);
          if(!s){ shots.push({title,id:"rpt-"+slug(title),dataUrl:fallbackShot.dataUrl,scaleText:fallbackShot.scaleText,legendHTML:"",count:0,note:emptyNote}); }
          else { if((s.count||0)===0) s.note=emptyNote; shots.push(s); }
        }else{
          shots.push({title,id:"rpt-"+slug(title),dataUrl:fallbackShot.dataUrl,scaleText:fallbackShot.scaleText,legendHTML:"",count:0,note:emptyNote});
        }
      }catch(err){
        console.warn("Mandatory section failed:", title, err);
        shots.push({title,id:"rpt-"+slug(title),dataUrl:fallbackShot.dataUrl,scaleText:fallbackShot.scaleText,legendHTML:"",count:0,note:emptyNote+" (layer unavailable)"});
      }
    }

    function dedupeShotsByTitle(shots, title){
      const target=(title||"").trim().toLowerCase();
      if(!target) return;
      let seen=false;
      for(let i=shots.length-1;i>=0;i--){
        const cur=(shots[i]?.title||"").trim().toLowerCase();
        if(cur===target){
          if(seen){ shots.splice(i,1); }
          else{ seen=true; }
        }
      }
    }

    let lastReportHTML=null, lastReportTitle="Property Report";

    /* ---------------- Build report ---------------- */
    $("btnPrintReport").addEventListener("click", async ()=>{
      const actions=$("rptActions");
      if(actions) actions.style.display="none";
      $("rptOverlay").style.display="grid";
      try{
        const result = await buildAndOpenReport();
        if(result && result.html){
          lastReportHTML = result.html;
          lastReportTitle = result.title || "Property Report";
          setRpt("Report ready", 100, "rptS4");
          const msg=$("rptReadyMsg"); if(msg) msg.textContent="Report ready";
          if(actions) actions.style.display="flex";
        }else{
          $("rptOverlay").style.display="none";
        }
      }catch(e){
        console.error(e);
        alert("Could not create report.");
        $("rptOverlay").style.display="none";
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
      try{
        showLoading(true);
        setRpt("Locating parcel...", 12);
        let geom=null, lotText="--", areaText="-- "+M2, classText="--", addressText="--", councilText="Noosa Shire Council";
        if(lastParcelInfo.feature){
          geom=lastParcelInfo.feature.geometry; ({lotText,areaText,classText,addressText,councilText}=lastParcelInfo);
        }else{
          const probe=await findParcelAtPoint(view.center);
          if(probe){ const info=parcelInfoFromFeature(probe); geom=probe.geometry; ({lotText,areaText,classText,addressText,councilText}=info); lastParcelInfo={feature:probe,...info}; }
        }
        setRpt("Parcel located", 18, "rptS1");

        if(geom){
          setRpt("Resolving address...", 25);
          try{ addressText=await resolveBestAddress(geom,lastParcelInfo.feature); }catch{}
          setRpt("Address resolved", 35, "rptS2");
          lastParcelInfo.addressText = addressText || lastParcelInfo.addressText;
        }

        setRpt("Rendering base map...", 42);
        let baseShot=null;
        try{
          baseShot = await withSatelliteBasemap(view, async()=>geom
            ? await withViewOnGeom(geom, async()=>{
                try{selLayer.visible=true;}catch{}
                try{ await withTimeout(waitViewIdle(160),RENDER_TIMEOUT_MS,"base map idle"); }catch{}
                return await withTimeout(takeReportScreenshot({format:"png",quality:95,width:SHOT_SIZE.width,height:SHOT_SIZE.height}),SCREENSHOT_TIMEOUT_MS,"base map screenshot");
              })
            : await withTimeout(takeReportScreenshot({format:"png",quality:95,width:SHOT_SIZE.width,height:SHOT_SIZE.height}),SCREENSHOT_TIMEOUT_MS,"base map screenshot"));
        }catch(error){
          console.warn("Base map screenshot unavailable; continuing report",error);
        }
        if(!baseShot) baseShot={dataUrl:BLANK_PNG,scaleText:reportScaleText(lastFittedReportScale)};
        let overlayBaseShot=baseShot;
        try{
          await view.map?.basemap?.load?.();
          await waitViewIdle(300);
          overlayBaseShot=geom
            ? (await screenshotFor([selLayer],"Overlay base",geom,false,{forceAllVisible:true}) || baseShot)
            : await takeReportScreenshot({format:"png",quality:95,width:SHOT_SIZE.width,height:SHOT_SIZE.height});
        }catch{}

        setRpt("Collecting overlays...", 55);
        const cats = geom ? await (async()=>{
          const out={zoning:[],utilities:[],acid:[],transport:[],air:[],noise:[],bushfire:[],others:[]};
          const arr=[]; walkAny(view.map,(n,underDNT)=>{ if(n && (n.type==="feature"||n.type==="sublayer") && (typeof n.queryFeatures==="function" || typeof n.queryFeatureCount==="function") && !underDNT) arr.push(n); });
          for(const n of arr){
            try{
              if(isQueenslandFfdiLayer(n)) continue;
              if(isSppBushfireLayer(n)) continue;
              await withTimeout(n.load(),QUERY_TIMEOUT_MS,"overlay layer load");
              const cnt=await countFeatures(n,geom); if(!cnt) continue;
              const t=n.title||"", p=nodePath(n);
              if(isZoning(t,p)) out.zoning.push(n);
              else if(isUtility(t,n.id,n.portalItem?.tags||[]) || isWaterOrSewer(p)) out.utilities.push(n);
              else if(isAcid(t,p)) out.acid.push(n);
              else if(isNoise(t,p)) out.noise.push(n);
              else if(isTransport(t,p)) out.transport.push(n);
              else if(isAir(t,p)) out.air.push(n);
              else if(isBushfire(t,p)) continue;
              else out.others.push(n);
            }catch{}
          }
          return out;
        })() : {zoning:[],utilities:[],acid:[],transport:[],air:[],noise:[],others:[]};

        const shots=[];
        const tasks=[
          ["Zoning", async()=>{ if(cats.zoning.length){ const s=await screenshotFor(cats.zoning,"Zoning",geom,true); if(s) shots.push(s); }}],
          ["Local bushfire", async()=>{ await addMandatorySection(shots,"Bushfire - Local Planning Scheme",collectLocalBushfireDisplayNodes,geom,overlayBaseShot,"No local bushfire level"); }],
          ["State bushfire", async()=>{ await addMandatorySection(shots,"Bushfire - Queensland State Mapping",collectStateBushfireDisplayNodes,geom,overlayBaseShot,"No state bushfire level"); }],
          ["Utilities", async()=>{ await addMandatorySection(shots,"Utilities",()=>collectLeafDisplayNodesByPredicate((n,t,p,id,tg)=>isUtility(t,id,tg)||isWaterOrSewer(p),{includeDNT:true}),geom,overlayBaseShot,"No utility overlay triggered for this property."); }],
          ["Acid overlays", async()=>{ if(cats.acid.length){ const s=await screenshotFor(cats.acid,"Acid overlays",geom); if(s) shots.push(s); }}],
          ["Transport", async()=>{ if(cats.transport.length){ const s=await screenshotFor(cats.transport,"Transport",geom); if(s) shots.push(s); }}],
          ["Air quality", async()=>{ if(cats.air.length){ const s=await screenshotFor(cats.air,"Air quality",geom); if(s) shots.push(s); }}],
          ["Local TNC", async()=>{ await addMandatorySection(shots,"Transport Noise Corridor - Local Mapping",collectLocalNoiseDisplayNodes,geom,overlayBaseShot,"No local Transport Noise Corridor level"); }],
          ["State TNC", async()=>{ await addMandatorySection(shots,"Transport Noise Corridor - Queensland State Mapping",collectStateNoiseDisplayNodes,geom,overlayBaseShot,"No state Transport Noise Corridor level"); }],
          ["Other overlays", async()=>{ for (const n of cats.others) { const s = await screenshotFor([n], n.title || "Overlay", geom); if (s) shots.push(s); } }]
        ];
        for(let i=0;i<tasks.length;i++){
          const [name,fn]=tasks[i];
          setRpt(`Rendering ${name}...`, 55 + Math.round(((i+1)/tasks.length)*30));
          await fn();
        }
        await addTriggeredStateHeritageReportSection({shots,map:view?.map||webmap,FeatureLayer,geometry:geom,screenshotFor,baseShot:overlayBaseShot});
        dedupeShotsByTitle(shots,"Transport Noise Corridor - Local Mapping");
        dedupeShotsByTitle(shots,"Transport Noise Corridor - Queensland State Mapping");
        setRpt("Overlays rendered", 87, "rptS3");
        let qscfData=null;
        if(geom){
          setRpt("Checking Queensland parcel information", 90);
          try{ qscfData=await queryQueenslandCadastralData({lotPlan:lotText,geometry:geom}); }
          catch(error){ console.warn("QSCF cadastral/easement lookup failed",error); }
        }

        setRpt("Composing document...", 93);
        const landscapeBaseName=(addressText&&addressText!=="--")
          ? addressText
          : ((lotText&&lotText!=="--")?`Lot ${lotText}, ${councilText}`:"Property Report");
        const landscapeReportTitle=String(`${landscapeBaseName} - Property Report`)
          .replace(/[\/\\:*?"<>|]+/g," ")
          .replace(/\s{2,}/g," ")
          .trim();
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
          qscfData,
          hasFlood:false,
          floodUrl:null,
          floodAuthority:councilText,
          renderScale:reportScaleHTML,
          planningLink:typeof buildPlanningSchemeLink==="function"?buildPlanningSchemeLink:undefined
        });
        return {html:landscapeHTML,title:landscapeReportTitle};
      }catch(e){ console.error("Noosa report generation failed",e); throw e; }
      finally{ showLoading(false); }
    }

    (function wireReportActions(){
      const openBtn=$("openReportBtn");
      if(openBtn){
        openBtn.addEventListener("click", ()=>{
          if(!isAccessActive()){
            setGateMessage("Session expired", "Your access window has ended. Please purchase again to open a report.");
            setGateVisible(true);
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

    /* ============================================================
       === Lot/Plan Search source (QLD) ============================
       ============================================================ */

    function normalizePlanText(p){
      return String(p||"").toUpperCase().replace(/\s+/g,"");
    }
    function parseLotPlan(text){
      if(!text) return null;
      let s=String(text).toUpperCase();
      s=s.replace(/[,]+/g," ").replace(/\bon\b/ig," ").replace(/\blot\b/ig," ").replace(/\s+/g," ").trim();
      let m = s.match(/^\s*(\d+)\s*\/\s*([A-Z]{1,4}\s*\d{1,8})\s*$/);
      if(m) return {lot:m[1], plan:normalizePlanText(m[2])};
      m = s.match(/^\s*(\d+)\s+([A-Z]{1,4}\s*\d{1,8})\s*$/);
      if(m) return {lot:m[1], plan:normalizePlanText(m[2])};
      m = s.match(/^\s*([A-Z]{1,4}\s*\d{1,8})\s+(\d+)\s*$/);
      if(m) return {lot:m[2], plan:normalizePlanText(m[1])};
      return null;
    }

    let _parcelLayerCache=null;
    async function getParcelLayers(){
      if(_parcelLayerCache) return _parcelLayerCache;
      const candidates=flattenFeatureNodes();
      const polys=[];
      for(const n of candidates){
        try{
          if(isSppBushfireLayer(n)) continue;
          await n.load();
          if(n.geometryType==="polygon" && (looksLikeParcelLayer(n) || hasParcelFields(n))){
            polys.push(n);
          }
        }catch{}
      }
      _parcelLayerCache=polys;
      return polys;
    }

    function escSQL(s){ return String(s).replace(/'/g,"''"); }
    function isIntegerField(f){ const t=String(f.type||"").toLowerCase(); return t.indexOf("integer")!==-1; }
    function isTextField(f){ const t=String(f.type||"").toLowerCase(); return t.indexOf("string")!==-1; }

    function buildLotPlanWhere(layer, lot, plan){
      const flds = Array.isArray(layer.fields)?layer.fields:[];
      const lotFields = flds.filter(f=>{
        const nm = (f.name||"").toUpperCase();
        if(/LOT_AREA/.test(nm)) return false;
        return /\b(LOT|LOTNO|LOT_NO|LOTNUMBER|LOT_NUM|LOTNUM)\b/.test(nm) || /^LOT$/.test(nm);
      });
      const planFields = flds.filter(f=>{
        const nm = (f.name||"").toUpperCase();
        return /\b(PLAN|PLAN_NO|PLANNO|LOT_PLAN|LOTPLAN|LOT_PLAN_TXT|LOTPLAN_TXT)\b/.test(nm);
      });

      const lotClauses=[];
      const lotNum = Number(lot);
      for(const f of lotFields){
        if(isIntegerField(f) && !Number.isNaN(lotNum)){
          lotClauses.push(`${f.name}=${lotNum}`);
        }else if(isTextField(f)){
          lotClauses.push(`UPPER(${f.name}) LIKE '%${escSQL(String(lot).toUpperCase())}%'`);
        }
      }

      const planClauses=[];
      const planU = escSQL(plan.toUpperCase());
      const planCompact = escSQL(plan.toUpperCase().replace(/[^A-Z0-9]/g,""));
      const lotPlanFull = escSQL((String(lot)+"/"+plan).toUpperCase());
      const lotPlanCompact = escSQL((String(lot)+plan).toUpperCase().replace(/[^A-Z0-9]/g,""));
      for(const f of planFields){
        if(isTextField(f)){
          const fieldExpr = `UPPER(${f.name})`;
          const scrubExpr = `REPLACE(REPLACE(REPLACE(${fieldExpr},' ',''),'-',''),'/','')`;
          planClauses.push(`${fieldExpr} LIKE '%${planU}%'`);
          planClauses.push(`${scrubExpr} LIKE '%${planCompact}%'`);
          if(/LOT[_ ]?PLAN|LOTPLAN|LOT_PLAN/i.test(f.name)){
            planClauses.push(`${fieldExpr} LIKE '%${lotPlanFull}%'`);
            planClauses.push(`${scrubExpr} LIKE '%${lotPlanCompact}%'`);
          }
        }
      }

      const parts=[];
      if(lotClauses.length) parts.push("("+lotClauses.join(" OR ")+")");
      if(planClauses.length) parts.push("("+planClauses.join(" OR ")+")");
      if(!parts.length) return null;
      return parts.join(" AND ");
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
            out.push({layer:L, feature:f});
          }
        }catch(e){ /* ignore per-layer errors */ }
      }
      return out;
    }
    async function focusOnLotPlan(lot, plan){
      if(!lot || !plan) return false;
      try{
        showLoading(true);
        try{ if(typeof mapStartupReady !== "undefined") await mapStartupReady; }catch{}
        try{ await view.when?.(); }catch{}
        const lotTrim = String(lot).trim();
        const planTrim = String(plan).trim();
        const matches = await queryLotPlanAcrossLayers(lotTrim, planTrim);
        if(!matches || !matches.length) return false;
        let feat = matches[0].feature;
        if(feat?.geometry && (feat.geometry.type==="point" || feat.geometry.type==="multipoint") && typeof findParcelAtPoint === "function"){
          const parcel = await findParcelAtPoint(feat.geometry);
          if(parcel) feat = parcel;
        }
        if(typeof focusOnParcelFeature === "function"){
          await focusOnParcelFeature(feat,{shouldZoom:true});
          return true;
        }
        const geom = feat?.geometry;
        if(!geom) return false;
        if(typeof outlineSelection === "function") outlineSelection(geom);
        if(typeof updateBadgesFromFeature === "function") updateBadgesFromFeature(feat);
        try{
          const target = geom.extent || geom;
          await view.goTo(target,{animate:false});
          if(typeof waitViewIdle === "function") await waitViewIdle(160);
        }catch{
          try{ await view.goTo(geom); }catch{}
        }
        if(typeof hideUnusedOverlaysFor === "function") await hideUnusedOverlaysFor(geom);
        if(typeof refreshGcccSetbacksForGeometry === "function") await refreshGcccSetbacksForGeometry(geom);
        if(typeof refreshSrrcSetbacksForGeometry === "function") await refreshSrrcSetbacksForGeometry(geom);
        if(typeof resolveBestAddress === "function"){
          try{
            const addr = await resolveBestAddress(geom, feat);
            if(addr && typeof lastParcelInfo === "object" && lastParcelInfo) lastParcelInfo.addressText = addr;
            if(typeof updateSummaryPanel === "function") updateSummaryPanel();
          }catch{}
        }
        if(typeof updateSideOverlaySummary === "function") updateSideOverlaySummary(geom);
        return true;
      }catch(err){
        console.warn("focusOnLotPlan error:", err);
        return false;
      }finally{
        showLoading(false);
      }
    }
    initPodUpload({ focusOnLotPlan });

    const lotPlanSource = {
      name: "Lot/Plan (QLD)",
      placeholder: "12/SP12345 or 'Lot 12 on SP12345'",
      getSuggestions: async (params)=>{
        const p = parseLotPlan(params.text);
        if(!p) return [];
        return [{
          key: p.lot+"/"+p.plan,
          text: "Lot "+p.lot+" on "+p.plan,
          sourceIndex: 0
        }];
      },
      getResults: async (params)=>{
        let txt = params.text || "";
        if(params.suggestResult && params.suggestResult.key) txt = params.suggestResult.key;
        const p = parseLotPlan(txt);
        if(!p) return [];
        const matches = await queryLotPlanAcrossLayers(p.lot, p.plan);
        return matches.map((m,i)=>({
          name: "Lot "+p.lot+" on "+p.plan+" — "+(m.layer.title||"Parcels"),
          feature: m.feature,
          extent: m.feature?.geometry?.extent
        }));
      },
      zoomScale: 1000
    };

    search.sources.add(lotPlanSource);

    wireSearchResultSelection(search, selectParcelAtPoint);
