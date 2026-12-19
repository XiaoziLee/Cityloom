import {chromium} from 'playwright'

// Exercise WebGL on Metal on macOS. Keep the software path for non-GPU CI.
export function launchBrowser(){
  const args=process.platform==='darwin'&&!process.env.CITYLOOM_SOFTWARE
    ?['--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=metal']
    :['--enable-unsafe-swiftshader']
  return chromium.launch({args})
}
