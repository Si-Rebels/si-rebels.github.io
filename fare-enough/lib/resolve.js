// Candidate resolver. Locality is settled from evidence, not from distance:
//  - a typed town must match the civil parish of the candidate's postcode (ONS data via postcodes.io), or Photon's own city/district text;
//  - a candidate whose area cannot be confirmed is refused, never offered as a pick;
//  - with no town typed and several places fit, it refuses and asks for the town;
//  - an exact postcode typed by the user settles the postcode, and only the postcode.
(function(root,factory){ if(typeof module==='object'&&module.exports){module.exports=factory();} else {root.PKR=factory();} })(typeof globalThis!=='undefined'?globalThis:this,function(){
  var CLUSTER_KM=0.15, MAX_PC=8, parishCache={};
  function norm(s){ return ' '+String(s||'').toLowerCase().replace(/['\u2019]/g,'').replace(/[^a-z0-9]+/g,' ').trim()+' '; }
  /* Exact, whole-name match. A composite parish name ("Bishops Lydeard and Cothelstone") is split on and/&, and the typed town must equal one whole part.
     "Petherton" does not match "North Petherton"; "Bridgwater" does not match "Bridgwater Without". */
  function nameFits(typed, area){
    var t=norm(typed).trim(); if(!t) return false;
    return String(area||'').split(/\s+(?:and|&)\s+/i).some(function(part){ return norm(part).trim()===t; });
  }
  function pcKeyOf(p){ return String(p||'').replace(/\s+/g,'').toUpperCase(); }
  function parishOf(fetchFn, pc){
    var k=pcKeyOf(pc); if(parishCache[k]!==undefined) return Promise.resolve(parishCache[k]);
    return fetchFn('https://api.postcodes.io/postcodes/'+encodeURIComponent(k)).then(function(r){
      if(r.status===404) return null;       /* unknown postcode: no evidence, not an outage */
      if(!r.ok) throw new Error('postcodes');
      return r.json();
    }).then(function(j){ var v=(j&&j.result)?(j.result.parish||''):null; parishCache[k]=v; return v; });
  }
  function clusters(MT, feats){
    var out=[];
    feats.forEach(function(f){
      var c=f.geometry.coordinates, hit=false;
      for(var i=0;i<out.length;i++){ var o=out[i].geometry.coordinates; if(MT.km([c[1],c[0]],[o[1],o[0]])<=CLUSTER_KM){hit=true;break;} }
      if(!hit) out.push(f);
    });
    return out;
  }
  function isRange(f){ return /^\d+\s+\d+$/.test(String(f.properties.housenumber||'')); }
  function refuse(label, sub){ return [{label:label, sub:sub, none:true}]; }
  function resolve(MT, PK, pack, q, photon, pcKey, fetchFn){
    fetchFn = fetchFn || (typeof fetch==='function'?fetch:null);
    var parsed=MT.parseQuery(q);
    var pk=pack?PK.lookup(pack,parsed):[];
    var wantType=PK.roadType(parsed.street), n=parseInt(parsed.house,10);
    /* only rows for this street (same road-type word when both have one) and this number, or a range that covers it */
    function relevant(f){
      var c=MT.toCandidate(f);
      if(!c.streetKey || c.streetKey!==parsed.streetKey) return false;
      var t=PK.roadType(f.properties.street||''); if(wantType && t && t!==wantType) return false;
      if(c.house===parsed.house) return true;
      return !!(c.range && isFinite(n) && n>=c.range.lo && n<=c.range.hi);
    }
    var all=(photon||[]).concat(pk).filter(relevant);
    if(pcKey) all=all.filter(function(f){ return pcKeyOf(f.properties.postcode)===pcKey; });
    var qNoTown=(parsed.houseRaw||'')+' '+(parsed.street||'');
    var typedTown=parsed.townLabel||'';
    var hasTown=!pcKey && parsed.townKeys.length>0;
    var stage;
    if(!hasTown){ stage=Promise.resolve({rows:all, notes:{}}); }
    else {
      var pcs=[]; all.forEach(function(f){ var p=pcKeyOf(f.properties.postcode); if(p && pcs.indexOf(p)<0) pcs.push(p); });
      var onStreet=all.filter(function(f){ return f.properties.street; });
      pcs=pcs.slice(0,MAX_PC);
      stage=Promise.all(pcs.map(function(p){ return parishOf(fetchFn,p).then(function(v){return [p,v];}); })).then(function(pairs){
        var par={}; pairs.forEach(function(x){par[x[0]]=x[1];});
        var rows=[], notes={};
        all.forEach(function(f){
          var p=pcKeyOf(f.properties.postcode), area=null;
          if(p && par[p]!==undefined && par[p]!==null) area=par[p];
          if(area!==null){ if(nameFits(typedTown,area)){ rows.push(f); notes[p]=area; } return; }
          /* no postcode evidence: only Photon's own city text for the same typed town counts */
          if(!p && f.properties.source!=='pack' && (nameFits(typedTown,f.properties.city) || nameFits(typedTown,f.properties.district))) rows.push(f);
        });
        return {rows:rows, notes:notes, elsewhere:all.length-rows.length};
      });
    }
    return stage.then(function(st){
      var rows=st.rows;
      if(hasTown && !rows.length){
        var any=MT.classify(qNoTown, all);
        if(any.verdict==='matched'||any.verdict==='range_match'){
          return refuse('Unable to confirm '+parsed.houseRaw+' '+parsed.street+' is in '+typedTown,
            'That number exists on a '+parsed.street+' in other areas, but its postcode is not in '+typedTown+'. Type the full postcode, or place the pin yourself.');
        }
        return MT.toSuggestItems(any);
      }
      if(!hasTown && !pcKey){
        var d={}; rows.forEach(function(f){ if(f.properties.housenumber){ d[String(f.properties.postcode||'?').split(' ')[0]]=1; } });
        var n=Object.keys(d).length;
        var any2=MT.classify(qNoTown, rows);
        if(n>1 && (any2.verdict==='matched'||any2.verdict==='range_match')) return refuse('Add the town',
          parsed.houseRaw+' '+parsed.street+' exists in '+n+' different places in Somerset. Type the town after the street (street, then a comma, then the town), or place the pin yourself.');
      }
      var exact=rows.filter(function(f){ return !isRange(f) && String(f.properties.housenumber)===String(parsed.house); });
      var ex=clusters(MT,exact), rg=clusters(MT,rows.filter(isRange));
      if(ex.length>1 || (!ex.length && rg.length>1)){
        var list=(ex.length>1?ex:rg).map(function(f){return f.properties.postcode||'no postcode in data';}).filter(function(v,i,a){return a.indexOf(v)===i;});
        return refuse('More than one match, add the postcode','Several places fit '+parsed.houseRaw+' '+parsed.street+(typedTown?' in '+typedTown:'')+' (postcodes in the data: '+list.join(', ')+'). Add the right postcode to the address, or place the pin yourself.');
      }
      var items=MT.toSuggestItems(MT.classify(qNoTown, rows));
      if(!items[0].none && hasTown){
        var pc=pcKeyOf(rows.length&&rows[0].properties.postcode); var a=st.notes[pc];
        if(a) items[0].sub=(items[0].sub?items[0].sub.replace(/\.$/,'')+'. ':'')+'Area confirmed from the postcode: parish of '+a+'.';
      }
      if(!items[0].none && pcKey) items[0].sub=(items[0].sub?items[0].sub.replace(/\.$/,'')+'. ':'')+'Postcode as typed.';
      return items;
    });
  }
  return {resolve:resolve, nameFits:nameFits};
});
