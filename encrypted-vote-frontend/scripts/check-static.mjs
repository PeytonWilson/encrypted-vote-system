import * as fs from "fs";
import * as path from "path";

const errors = [];

function checkFile(filePath, checkFn) {
  if (!fs.existsSync(filePath)) {
    return;
  }
  const content = fs.readFileSync(filePath, "utf-8");
  checkFn(content, filePath);
}

function checkDirectory(dirPath, checkFn) {
  if (!fs.existsSync(dirPath)) {
    return;
  }
  const files = fs.readdirSync(dirPath, { recursive: true });
  for (const file of files) {
    const filePath = path.join(dirPath, file);
    if (fs.statSync(filePath).isFile()) {
      checkFile(filePath, checkFn);
    }
  }
}

// Check for SSR/ISR/Edge/API Route violations
checkDirectory("./app", (content, filePath) => {
  const violations = [
    { pattern: /getServerSideProps/, name: "getServerSideProps" },
    { pattern: /getStaticProps/, name: "getStaticProps" },
    { pattern: /getStaticPaths/, name: "getStaticPaths" },
    { pattern: /server-only/, name: "server-only import" },
    { pattern: /next\/headers/, name: "next/headers" },
    { pattern: /cookies\(\)/, name: "cookies()" },
    { pattern: /dynamic\s*=\s*['"]force-dynamic['"]/, name: "dynamic='force-dynamic'" },
  ];

  violations.forEach(({ pattern, name }) => {
    if (pattern.test(content)) {
      errors.push(`❌ ${filePath}: Found ${name}`);
    }
  });
});

// Check for API routes
if (fs.existsSync("./app/api") || fs.existsSync("./pages/api")) {
  errors.push("❌ Found API routes directory (app/api or pages/api)");
}

// Check for dynamic routes without generateStaticParams
checkDirectory("./app", (content, filePath) => {
  if (filePath.includes("[") && filePath.includes("]")) {
    const dir = path.dirname(filePath);
    const generateStaticParamsPath = path.join(dir, "generateStaticParams.ts");
    const generateStaticParamsPathTsx = path.join(dir, "generateStaticParams.tsx");
    
    if (!fs.existsSync(generateStaticParamsPath) && !fs.existsSync(generateStaticParamsPathTsx)) {
      errors.push(`❌ ${filePath}: Dynamic route without generateStaticParams`);
    }
  }
});

if (errors.length > 0) {
  console.error("\n❌ Static export check failed:\n");
  errors.forEach((error) => console.error(error));
  process.exit(1);
} else {
  console.log("✅ Static export check passed!");
}


