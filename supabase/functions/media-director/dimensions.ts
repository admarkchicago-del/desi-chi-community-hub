export function imageDimensions(bytes:Uint8Array,mime:string){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let width=0,height=0;
 if(mime==='image/png'&&bytes.length>=24){width=view.getUint32(16);height=view.getUint32(20);}
 else if(mime==='image/jpeg'){let offset=2;while(offset+4<bytes.length){if(bytes[offset]!==255)throw new Error('Malformed JPEG');const marker=bytes[offset+1];offset+=2;if(marker===216||marker===217)continue;const size=view.getUint16(offset);if(size<2||offset+size>bytes.length)throw new Error('Malformed JPEG');if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){if(size<7)throw new Error('Malformed JPEG');height=view.getUint16(offset+3);width=view.getUint16(offset+5);break;}offset+=size;}}
 if(width<1||height<1||width>12000||height>12000||width*height>25000000)throw new Error('Image dimensions exceed safe processing limits');return {width,height};
}
