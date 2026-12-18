import {thumbnailCSS} from './thumbnails.mjs'
export default {
  plugins:[{
    name:'cityloom-model-palette',
    transformIndexHtml(html){
      return html.replace('</head>','<style>'+thumbnailCSS()+'</style></head>')
    }
  }]
}
