export async function droppedFiles(data:DataTransfer){
  const files:File[]=[],folders=new Map<File,string>()
  // Capture drag payload synchronously, before the browser clears its protected data store.
  const items=Array.from(data.items).filter(i=>i.kind==='file').map(i=>({entry:i.webkitGetAsEntry?.(),file:i.getAsFile()}))
  if(!items.length)return {files:Array.from(data.files),folders}
  async function visit(entry:FileSystemEntry,parent:string){
    if(entry.isFile){
      const file=await new Promise<File>((ok,fail)=>(entry as FileSystemFileEntry).file(ok,fail))
      files.push(file);folders.set(file,parent)
    }else if(entry.isDirectory){
      const reader=(entry as FileSystemDirectoryEntry).createReader()
      while(true){
        const batch=await new Promise<FileSystemEntry[]>((ok,fail)=>reader.readEntries(ok,fail))
        if(!batch.length)break
        for(const child of batch)await visit(child,entry.name)
      }
    }
  }
  for(const item of items){
    if(item.entry)await visit(item.entry,'')
    else if(item.file)files.push(item.file)
  }
  return {files,folders}
}
