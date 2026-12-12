#:sdk Microsoft.NET.Sdk.Web
#:package Yarp.ReverseProxy
#:property PublishAot=false

using Microsoft.AspNetCore.Server.Kestrel.Core;
using Yarp.ReverseProxy.Forwarder;
using Yarp.ReverseProxy.Transforms;

// Local development only. Kestrel can use the trusted localhost certificate
// without writing a copy of the private key for the Node process.
var builder = WebApplication.CreateBuilder(args);
builder.Logging.SetMinimumLevel(LogLevel.Warning);
builder.WebHost.ConfigureKestrel(server => server.ListenLocalhost(3000, endpoint =>
{
    // Use the same HTTP/1.1 WebSocket upgrade as the internal Next.js server.
    endpoint.Protocols = HttpProtocols.Http1;
    endpoint.UseHttps();
}));
builder.Services.AddHttpForwarder();
var app = builder.Build();
app.Use(async (context, next) =>
{
    if (!string.Equals(context.Request.Host.Host, "localhost", StringComparison.OrdinalIgnoreCase))
    {
        context.Response.StatusCode = StatusCodes.Status400BadRequest;
        return;
    }
    await next();
});
// Let ASP.NET handle voice upgrades and their HTTP error responses directly.
// Next.js handles all page requests, normal rewrites and its own dev socket.
var forwarding = new ForwarderRequestConfig { ActivityTimeout = TimeSpan.FromMinutes(4) };
var api = new Uri(builder.Configuration["GLOSIFY_API_ORIGIN"] ?? "https://localhost:7032");
app.MapForwarder("/api/avatar/sessions/{id:guid}/voice", api.GetLeftPart(UriPartial.Authority),
    forwarding, transforms => transforms.AddOriginalHost());
app.MapForwarder("/{**path}", "http://127.0.0.1:3001",
    forwarding, transforms => transforms.AddOriginalHost());
app.Lifetime.ApplicationStarted.Register(() => Console.WriteLine("Open https://localhost:3000 in your browser."));
await app.RunAsync();
