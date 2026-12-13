import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const publicDir=new URL('../public/',import.meta.url);
const read=name=>readFileSync(new URL(name,publicDir),'utf8');
const context=vm.createContext({});
vm.runInContext(read('professional-certificates.js'),context);
vm.runInContext(read('certificates.js'),context);
const mapping=vm.runInContext('certificateArtwork',context);
const expected={
 excel:'excel',
 'descriptive-analytics-data-pre-processing-using-python':'python',
 'hr-analytics':'hr', 'marketing-analytics':'marketing',
 'dashboarding-storytelling-using-tableau':'tableau',
 forecasting:'forecasting', 'social-media':'social', 'power-bi':'power-bi'
};
test('all eight supplied illustrations map to exact approved catalogue IDs',()=>{
 assert.equal(Object.keys(mapping).length,8);
 for(const [slug,asset]of Object.entries(expected)){
  assert.ok(context.professionalCertificates.find(c=>c.slug===slug),slug);
  assert.equal(mapping['cert-'+slug],asset);
  for(const extension of ['svg','png'])assert.ok(readFileSync(new URL(`images/atlas-premium-v3/${asset}-master.${extension}`,publicDir)).length>0);
  const svg=read(`images/atlas-premium-v3/${asset}-master.svg`);
  assert.match(svg,/viewBox="0 0 1200 675"/);
  assert.doesNotMatch(svg,/<script|<foreignObject|(?:href|src)="https?:/i);
  const card=vm.runInContext(`certificateIllustration(${JSON.stringify('cert-'+slug)})`,context);
  const hero=vm.runInContext(`certificateIllustration(${JSON.stringify('cert-'+slug)},true)`,context);
  assert.match(card,new RegExp(asset+'-master.svg'));
  assert.match(card,new RegExp(asset+'-master.png'));
  assert.match(card,/alt=""/);
  assert.match(card,/Illustration · sample data/);
  assert.match(card,/loading="lazy"/);
  assert.match(hero,/loading="eager"/);
 }
});
test('unmapped certificates retain their existing rendering, including distinct Python programming course',()=>{
 for(const id of ['cert-python','cert-databases','python','__proto__','toString','unknown'])assert.equal(vm.runInContext(`certificateIllustration(${JSON.stringify(id)})`,context),'');
 assert.equal(readdirSync(new URL('images/atlas-premium-v3/',publicDir)).length,16);
});

test('official logo retains the exact supplied bytes',()=>{
 const logo=readFileSync(new URL('images/cropped-liberland-512x512-1.png',publicDir));
 assert.equal(createHash('sha256').update(logo).digest('hex'),'bf0d30f606afbc65ecf4f5697a31099fb019f7f9ea8dddd4f8242207c964de46');
});
