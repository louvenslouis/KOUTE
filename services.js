import {staticSite} from './routes.js';

export const services = [
  {id:'bible', icon:'book-open', art:'book', title:['La Bible','Bib la','The Bible'], short:['Bible','Bib','Bible']},
  {id:'chants', icon:'music', art:'church', title:['Chants d’Espérance','Chan Desperans','Chants d’Espérance'], short:['Chants','Chan','Hymns']},
  {id:'podcasts', icon:'headphones', art:'listener', title:['À écouter','Pou koute','Listen']}
].filter(service=>!staticSite||service.id!=='podcasts');

export function validServices(value) {
  const enabled=value?.enabled;
  return Array.isArray(enabled) && enabled.length>0 && enabled.length<=services.length &&
    new Set(enabled).size===enabled.length && enabled.includes(value.start) &&
    enabled.every(id=>services.some(service=>service.id===id)) &&
    Object.keys(value).length===2;
}

// Les pages de la collection et du Studio font partie du même service audio.
const podcastPages=new Set([
  'podcasts','explorer','bibliotheque','favoris','historique','abonnements','telechargements',
  'titre','chaine','playlist','album','publier','publications','moderation'
]);
export function serviceOf(page) {
  if(podcastPages.has(page))return 'podcasts';
  return services.find(service=>service.id===page)?.id;
}

export function landingPage(page,selection) {
  const id=serviceOf(page);
  if(!page || (id && !selection.enabled.includes(id)))return selection.start;
  return page;
}

export function readerTab(page,query){
  const view=query.get('vue');
  if(view==='favoris'||(page==='bible'&&view==='notes'))return view;
  if(view==='recherche'||query.get('q'))return 'recherche';
  return '';
}
