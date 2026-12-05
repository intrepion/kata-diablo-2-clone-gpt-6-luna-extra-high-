const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../..');
const tools=path.join(root,'coverage-tools');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'ashen-wilds-report-'));
try{
 fs.copyFileSync(path.join(root,'game.ts'),path.join(scratch,'game.ts'));
 const staged=path.join(scratch,'coverage-tools');fs.mkdirSync(staged);
 fs.symlinkSync(path.join(tools,'node_modules'),path.join(staged,'node_modules'),'junction');
 const original=fs.readFileSync(path.join(tools,'game.test.cjs'),'utf8');
 const extra=fs.readFileSync(path.join(__dirname,'extra.inc'),'utf8');
 fs.writeFileSync(path.join(staged,'game.test.cjs'),original+'\n'+extra);
 const run=spawnSync(process.execPath,['--test',path.join(staged,'game.test.cjs')],{stdio:'inherit'});
 if(run.status!==0)throw run.error || new Error('Coverage tests failed');
}finally{fs.rmSync(scratch,{recursive:true,force:true});}
