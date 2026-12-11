export function cueOwner({menu,dialogue,hunt,context,relicRoute,huntRoute,notice,explicitReturn,returnNotice,objective}){
 // Only the explicit east-trail return can share the screen with ambient chatter.
 const requested=explicitReturn&&relicRoute&&!huntRoute;
 if(menu||(dialogue&&!((requested||objective)&&dialogue==='ambient-talk')))return 'none';
 if(hunt)return 'hunt';
 if(context)return 'context';
 if(notice&&!(requested&&returnNotice))return 'notice';
 if(huntRoute)return 'huntRoute';
 if(relicRoute)return 'relicRoute';
 if(objective)return 'objective';
 return 'none';
}
