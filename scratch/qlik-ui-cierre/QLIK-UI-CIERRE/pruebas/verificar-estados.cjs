// Ejecutar desde el repositorio con node y TypeScript disponible.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require(process.env.TYPESCRIPT_MODULE || 'typescript');
const repo = process.argv[2] || process.cwd();
const file = path.join(repo,'apps/web/src/modulos/descargas/presentacion-administracion.ts');
const result = ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});
assert.equal((result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error).length,0);
const mod={exports:{}};new Function('module','exports',result.outputText)(mod,mod.exports);
const f=mod.exports.presentarEstadoAdministracion;
const cases=[
 [{estado:'fallida',resultado:{estado:'pendiente'}},'Fallida','Ver detalle'],
 [{estado:'error',resultado:{estado:'disponible'},archivosExistentes:true},'Fallida','Ver detalle'],
 [{estado:'detenida',resultado:{estado:'pendiente'}},'Cancelada','Ver detalle'],
 [{estado:'cancelando',resultado:{estado:'disponible'},archivosExistentes:true},'Cancelación solicitada','Ver progreso'],
 [{estado:'completada',resultado:{estado:'sin_archivos',filasExportadas:'0'}},'Sin registros','Ver detalle'],
 [{estado:'completada',resultado:{estado:'sin_archivos',filasExportadas:'12'}},'Sin archivos','Ver detalle'],
 [{estado:'completada',resultado:{estado:'sin_archivos',filasExportadas:null}},'Sin archivos','Ver detalle'],
 [{estado:'completada',resultado:{estado:'sin_archivos',filasExportadas:''}},'Sin archivos','Ver detalle'],
 [{estado:'completada',resultado:{estado:'disponible'},archivosExistentes:false,archivos:[{}]},'Disponibilidad sin confirmar','Ver detalle'],
 [{estado:'completada',resultado:{estado:'disponible'},archivosExistentes:true,archivos:[]},'Archivos disponibles','Ver archivos'],
 [{estado:'completada',resultado:{estado:'disponible'},archivos:[{}]},'Archivos disponibles','Ver archivos'],
 [{estado:'completada',resultado:{estado:'disponible'},archivos:[]},'Disponibilidad sin confirmar','Ver detalle'],
 [{estado:'completada',resultado:{estado:'error_parcial'},archivosExistentes:true},'Resultados incompletos','Ver resultados'],
 [{estado:'completada',resultado:{estado:'eliminado'}},'Archivos eliminados','Ver detalle'],
];
for(const [obj,etiqueta,accion] of cases){const estado=f(obj);assert.equal(estado.etiqueta,etiqueta);assert.equal(estado.accion,accion);}
console.log(`${cases.length} casos de clasificación administrativa aprobados`);
