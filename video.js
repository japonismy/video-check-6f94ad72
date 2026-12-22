async function readVideo(file) {
  const ERR = 'MP4ファイルまたはMP4を1つ含む無圧縮ZIPファイルを選択してください。';
  try {
    const head = await file.slice(0, 4).arrayBuffer();
    if (head.byteLength < 4) throw new Error(ERR);
    const sig = new DataView(head).getUint32(0, false);

    if (sig === 0x504b0304) {
      let offset = 0;
      for (let i = 0; i < 16; i++) {
        const hb = await file.slice(offset, offset + 30).arrayBuffer();
        if (hb.byteLength < 30) break;
        const dv = new DataView(hb);
        if (dv.getUint32(0, true) !== 0x04034b50) break;

        const flags = dv.getUint16(6, true);
        const method = dv.getUint16(8, true);
        const compSize = dv.getUint32(18, true);
        const uncompSize = dv.getUint32(22, true);
        const nameLen = dv.getUint16(26, true);
        const extraLen = dv.getUint16(28, true);

        if (flags & 0x09) throw new Error(ERR);
        if (compSize === 0xffffffff || uncompSize === 0xffffffff) throw new Error(ERR);

        const nameOffset = offset + 30;
        const nameBuf = await file.slice(nameOffset, nameOffset + nameLen).arrayBuffer();
        const name = new TextDecoder('utf-8').decode(nameBuf);
        const dataOffset = nameOffset + nameLen + extraLen;

        if (dataOffset + compSize > file.size) throw new Error(ERR);

        if (/\.mp4$/i.test(name)) {
          if (method !== 0 || compSize !== uncompSize) throw new Error(ERR);
          const fb = await file.slice(dataOffset, dataOffset + 8).arrayBuffer();
          const fv = new Uint8Array(fb);
          if (fb.byteLength < 8 || String.fromCharCode(fv[4], fv[5], fv[6], fv[7]) !== 'ftyp') {
            throw new Error(ERR);
          }
          return file.slice(dataOffset, dataOffset + compSize, 'video/mp4');
        }

        offset = dataOffset + compSize;
      }
      throw new Error(ERR);
    }

    const fb = await file.slice(0, 8).arrayBuffer();
    const fv = new Uint8Array(fb);
    if (fb.byteLength < 8 || String.fromCharCode(fv[4], fv[5], fv[6], fv[7]) !== 'ftyp') {
      throw new Error(ERR);
    }
    return file.slice(0, file.size, 'video/mp4');
  } catch (e) {
    throw new Error(ERR);
  }
}

