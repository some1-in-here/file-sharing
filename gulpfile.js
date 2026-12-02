const gulp = require("gulp");
const webpack = require("webpack-stream");
const sourcemaps = require("gulp-sourcemaps");
const rename = require('gulp-rename');
const {spawn} = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const nodemon = require("nodemon");
const sass = require('gulp-sass')(require('sass'));
const dist = "./dist/";
const src = "./src/";

gulp.task("copy-handlebar-views", () => {
  return gulp.src(src + "/views/**/*.hbs")
    .pipe(gulp.dest(dist + "/views"))
});

gulp.task("copy-fonts", () => {
  return gulp.src(src + "/fonts/**/*.*", {encoding: false})
    .pipe(gulp.dest(dist + "/public/fonts"))
});

gulp.task("copy-assets", () => {
  return gulp.src(src + "/assets/**/*.*", {encoding: false})
    .pipe(gulp.dest(dist + "/public/assets"))
})

gulp.task("copy-env-file", () => {
  return gulp.src(src + "/server/.env.json", {allowEmpty: true})
    .pipe(gulp.dest(dist));
})

gulp.task("serve", (done) => {
  const envFile = path.join(dist, ".env.json");
  if (fs.existsSync(envFile)) {
    const config = JSON.parse(fs.readFileSync(envFile, "utf8"));
    for (const [key, value] of Object.entries(config)) {
      if (process.env[key] === undefined) process.env[key] = String(value);
    }
  }
  nodemon({
    script: dist + "/index.js",
    ext: "js hbs css",
    watch: [dist],
    ignore: [dist + "/users-data/**"]
  }).on("quit", done);
});

function compile(project) {
  return spawn(process.execPath, [require.resolve("typescript/bin/tsc"), "-p", project], {
    stdio: "inherit"
  });
}

gulp.task("build-ts", () => compile("./src/tsconfig.json"));
gulp.task("build-server-ts", () => compile("./src/server/tsconfig.json"));

gulp.task("build-js", () => {
  return gulp.src(src + "/buildJS/main.js")
    .pipe(webpack({
      mode: 'development',
      output: {
        filename: 'bundle.js'
      },
      watch: false,
      devtool: "source-map",
      module: {
        rules: [
          {
            test: /\.m?js$/,
            exclude: /(node_modules|bower_components)/,
            resolve: {
              fullySpecified: false
            },
            use: {
              loader: 'babel-loader',
              options: {
                presets: [['@babel/preset-env', {
                  debug: true,
                  corejs: 3,
                  useBuiltIns: "usage"
                }]]
              }
            }
          }
        ]
      }
    }, require("webpack")))
    .pipe(gulp.dest(dist + "/public/scripts"))
});

gulp.task("build-styles", () => {
  return gulp.src(src + "/styles/main.@(scss|sass)")
    .pipe(sourcemaps.init())
    .pipe(sass().on("error", sass.logError))
    .pipe(sourcemaps.write())
    .pipe(rename("style.css"))
    .pipe(gulp.dest(dist + "/public/styles"))
})

gulp.task("watch", (done) => {
  gulp.watch(src + "server/**/*.ts", gulp.series("build-server-ts"));
  gulp.watch(src + "views/**/*.hbs", gulp.parallel("copy-handlebar-views"));
  gulp.watch(src + "scripts/**/*.ts", gulp.series("build-ts", "build-js"));
  gulp.watch(src + "styles/**/*.@(scss|sass)", gulp.parallel("build-styles"));
  gulp.watch(src + "assets/**/*.*", gulp.parallel("copy-assets"));
  gulp.watch(src + "fonts/**/*.*", gulp.parallel("copy-fonts"));
  done();
})

gulp.task("build", gulp.parallel("copy-env-file", "build-server-ts", gulp.series("build-ts", "build-js"), "copy-handlebar-views", "build-styles", "copy-assets", "copy-fonts"));

gulp.task("default", gulp.series("build", gulp.parallel("watch", "serve")));
