// DEV ONLY candidate. Turns pack rows for the typed street into Photon-shaped features
// so the existing classify() rules (locality, range, refusal) decide. No new verdict logic.
(function(root,factory){ if(typeof module==='object'&&module.exports){module.exports=factory();} else {root.PK=factory();} })(typeof globalThis!=='undefined'?globalThis:this,function(){
  var ABBR={rd:'road',st:'street',ln:'lane',ave:'avenue',cl:'close',dr:'drive',cres:'crescent',pl:'place',ter:'terrace',gdns:'gardens',sq:'square',ct:'court'};
  var TYPES={road:1,street:1,lane:1,avenue:1,close:1,drive:1,way:1,crescent:1,place:1,terrace:1,gardens:1,walk:1,row:1,hill:1,green:1,square:1,parade:1,grove:1,mews:1,court:1,park:1,view:1,rise:1,orchard:1,causeway:1};
  /* the road-type word, spelled out; '' when the name has none. A key drops it, so "Hamp Street" and "Hamp Avenue" share a key and must be told apart here. */
  function roadType(s){ var t=String(s||'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').trim().split(/\s+/); for(var i=t.length-1;i>=0;i--){ var w=ABBR[t[i]]||t[i]; if(TYPES[w]) return w; } return ''; }
  function lookup(pack, parsed){
    if(!pack||!parsed||!parsed.streetKey||!parsed.house) return [];
    var rows=pack.streets[parsed.streetKey]||[], n=parseInt(parsed.house,10), out=[];
    var wantType=roadType(parsed.street);
    rows.forEach(function(r){
      var haveType=roadType(r[4]);
      if(wantType && haveType && wantType!==haveType) return;
      var hn=r[0], exact=(hn===parsed.house), rg=hn.match(/^(\d+)[a-z]?\s*[-\u2013\/]\s*(\d+)[a-z]?$/);
      var covers=rg && isFinite(n) && n>=+rg[1] && n<=+rg[2];
      if(!exact && !covers) return;
      out.push({properties:{housenumber:hn.replace(/[-\u2013\/]/,' '),street:r[4],postcode:r[3],city:(r[3]||''),type:'house',source:'pack'},geometry:{coordinates:[r[1],r[2]]}});
    });
    return out;
  }
  /* A typed street with no town can exist in several places. Count the distinct postcode districts among
     the hits; more than one means the caller should ask for the town instead of picking one. */
  function ambiguity(feats, parsed){
    if(parsed && parsed.townKeys && parsed.townKeys.length) return null;
    var d={}; feats.forEach(function(f){ d[String(f.properties.postcode||'?').split(' ')[0]]=1; });
    var ks=Object.keys(d); return ks.length>1 ? ks.sort() : null;
  }
  return {lookup:lookup, ambiguity:ambiguity, roadType:roadType};
});
